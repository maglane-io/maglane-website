import {
  EVENTS,
  H,
  HOLD_TICKS,
  LAST,
  OPENED,
  PAD,
  RECOVERED,
  THRESHOLD,
  TICK_MS,
  VALUES,
  alertState,
  clock,
  x,
  y,
} from '../sections/alertsData';
import { observeAnimateInView } from './animateInView';

const SVG_NS = 'http://www.w3.org/2000/svg';

export function mountAlerts(section: HTMLElement): () => void {
  const frameWrap = section.querySelector<HTMLElement>('.al-frame');
  const svg = section.querySelector<SVGSVGElement>('.al-chart');
  const log = section.querySelector<HTMLOListElement>('.al-log');
  const replayButton = section.querySelector<HTMLButtonElement>('.al-replay');
  const footerLeft = section.querySelector<HTMLElement>('.frame-cap-foot > span:first-child');
  if (!frameWrap || !svg || !log || !replayButton || !footerLeft) return () => {};

  const areaPath = svg.querySelector<SVGPathElement>('.al-area');
  const linePath = svg.querySelector<SVGPathElement>('.al-line');
  const headLine = svg.querySelector<SVGLineElement>('.al-head');
  const pointsGroup = svg.querySelector<SVGGElement>('[data-al-points]');
  const incidentRect = svg.querySelector<SVGRectElement>('.al-incident');
  if (!areaPath || !linePath || !headLine || !pointsGroup || !incidentRect) return () => {};

  let minute = LAST;
  let started = false;
  let hold = 0;
  let isActive = false;
  let timer = 0;
  let shownCount = EVENTS.length;

  const renderMinute = (nextMinute: number, resetLog = false) => {
    minute = nextMinute;
    const value = VALUES[minute]!;

    let pathD = '';
    for (let i = 0; i <= minute; i += 1) {
      pathD += `${i === 0 ? 'M' : ' L'}${x(i)} ${y(VALUES[i]!)}`;
    }
    const areaD = `${pathD} L${x(minute)} ${y(0)} L${x(0)} ${y(0)} Z`;
    linePath.setAttribute('d', pathD);
    areaPath.setAttribute('d', areaD);

    const headX = String(x(minute));
    headLine.setAttribute('x1', headX);
    headLine.setAttribute('x2', headX);

    if (minute >= OPENED) {
      const incidentEnd = Math.min(minute, RECOVERED);
      incidentRect.setAttribute('width', String(Math.max(0, x(incidentEnd) - x(OPENED))));
      incidentRect.style.display = '';
    } else {
      incidentRect.style.display = 'none';
    }

    // Update points cleanly
    const existingCount = pointsGroup.children.length;
    const targetCount = minute + 1;
    if (existingCount > targetCount) {
      while (pointsGroup.children.length > targetCount) {
        pointsGroup.lastElementChild?.remove();
      }
    } else if (existingCount < targetCount) {
      for (let i = existingCount; i < targetCount; i += 1) {
        const v = VALUES[i]!;
        const c = document.createElementNS(SVG_NS, 'circle');
        c.setAttribute('class', v < THRESHOLD ? 'al-pt al-pt-bad' : 'al-pt');
        c.setAttribute('cx', String(x(i)));
        c.setAttribute('cy', String(y(v)));
        pointsGroup.appendChild(c);
      }
    }
    for (let i = 0; i < targetCount; i += 1) {
      pointsGroup.children[i]?.setAttribute('r', i === minute ? '4' : '2.2');
    }

    // Update log list preserving CSS entrance animations on newly revealed items
    const nextEvents = EVENTS.filter((event) => event.minute <= minute);
    if (resetLog || nextEvents.length < shownCount) {
      log.replaceChildren();
      shownCount = 0;
    }
    if (nextEvents.length === 0) {
      if (!log.querySelector('.al-empty')) {
        const empty = document.createElement('li');
        empty.className = 'al-empty';
        empty.textContent = 'No incidents. Watching the pool.';
        log.replaceChildren(empty);
      }
    } else {
      log.querySelector('.al-empty')?.remove();
      for (let i = shownCount; i < nextEvents.length; i += 1) {
        const ev = nextEvents[i]!;
        const li = document.createElement('li');
        li.className = `al-ev al-ev-${ev.tone}`;

        const timeSpan = document.createElement('span');
        timeSpan.className = 'al-time';
        timeSpan.textContent = clock(ev.minute);

        const dot = document.createElement('span');
        dot.className = 'al-dot';
        dot.setAttribute('aria-hidden', 'true');

        const textWrap = document.createElement('span');
        textWrap.className = 'al-text';
        const strong = document.createElement('strong');
        strong.textContent = ev.title;
        const detail = document.createElement('span');
        detail.textContent = ev.detail;
        textWrap.append(strong, detail);

        li.append(timeSpan, dot, textWrap);
        log.appendChild(li);
      }
      shownCount = nextEvents.length;
    }

    footerLeft.textContent = `${clock(minute)} · ${value} usable · ${alertState(minute)}`;
  };

  // Ensure incident rect has exact geometry attributes
  incidentRect.setAttribute('x', String(x(OPENED)));
  incidentRect.setAttribute('y', String(PAD.top));
  incidentRect.setAttribute('height', String(H - PAD.top - PAD.bottom));

  const onReplay = () => {
    hold = 0;
    started = true;
    renderMinute(isActive ? 0 : LAST, true);
  };
  replayButton.addEventListener('click', onReplay);

  const stopObserver = observeAnimateInView(frameWrap, (active) => {
    isActive = active;
    window.clearInterval(timer);
    timer = 0;
    if (active) {
      timer = window.setInterval(() => {
        if (!started) {
          started = true;
          renderMinute(0, true);
          return;
        }
        if (minute < LAST) {
          renderMinute(minute + 1);
          return;
        }
        hold += 1;
        if (hold < HOLD_TICKS) return;
        hold = 0;
        renderMinute(0, true);
      }, TICK_MS);
    }
  });

  return () => {
    window.clearInterval(timer);
    stopObserver();
    replayButton.removeEventListener('click', onReplay);
  };
}
