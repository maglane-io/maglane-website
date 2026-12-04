import { randomRoute } from '../exampleRoutes';
import {
  CHECK_COLUMNS,
  CHECK_COUNT,
  CHECK_ROWS,
  ROTATE_UPSTREAMS,
  SCRAPE_INITIAL_TOTAL,
  SCRAPE_VISIBLE_ROWS,
  seededCheckStates,
  settleCheckCell,
  type CellState,
} from '../illustrations/data';
import { observeAnimateInView } from './animateInView';

function makeFeedRow(address: string, protocol: string): HTMLDivElement {
  const row = document.createElement('div');
  row.className = 'feed-row';

  const plus = document.createElement('span');
  plus.className = 'plus';
  plus.textContent = '+';

  const addr = document.createElement('span');
  addr.textContent = address;

  const proto = document.createElement('span');
  proto.className = 'src';
  proto.textContent = protocol;

  row.append(plus, addr, proto);
  return row;
}

export function mountScrapeIllustration(button: HTMLElement): () => void {
  const feed = button.querySelector<HTMLElement>('.feed');
  const footerSpan = button.querySelector<HTMLElement>('.frame-cap-foot span');
  if (!feed || !footerSpan) return () => {};

  let total = SCRAPE_INITIAL_TOTAL;
  let timer = 0;

  const add = (count: number) => {
    for (let i = 0; i < count; i += 1) {
      const route = randomRoute();
      feed.appendChild(makeFeedRow(route.address, route.protocol));
      while (feed.children.length > SCRAPE_VISIBLE_ROWS) {
        feed.firstElementChild?.remove();
      }
    }
    total += count;
    footerSpan.textContent = `pool ${total.toLocaleString('en-US')} routes`;
  };

  const onClick = () => add(4);
  button.addEventListener('click', onClick);

  const stopObserver = observeAnimateInView(button, (active) => {
    window.clearInterval(timer);
    timer = 0;
    if (active) {
      timer = window.setInterval(() => add(1), 1100);
    }
  });

  return () => {
    window.clearInterval(timer);
    stopObserver();
    button.removeEventListener('click', onClick);
  };
}

export function mountCheckIllustration(button: HTMLElement): () => void {
  const cellNodes = Array.from(button.querySelectorAll<HTMLElement>('.cell'));
  const footerSpan = button.querySelector<HTMLElement>('.frame-cap-foot span');
  if (cellNodes.length !== CHECK_COUNT || !footerSpan) return () => {};

  const states: CellState[] = seededCheckStates();
  let alive = 0;
  let dead = 0;
  for (let i = 0; i < CHECK_COUNT; i += 1) {
    if (states[i] === 'alive') alive += 1;
    else if (states[i] === 'dead') dead += 1;
  }

  let sweep: number | null = null;
  let isActive = false;
  let timer = 0;

  const setCell = (index: number, nextState: CellState) => {
    const prev = states[index]!;
    if (prev === nextState) return;
    if (prev === 'alive') alive -= 1;
    else if (prev === 'dead') dead -= 1;
    if (nextState === 'alive') alive += 1;
    else if (nextState === 'dead') dead += 1;
    states[index] = nextState;
    cellNodes[index]!.dataset.s = nextState;
  };

  const updateFooter = () => {
    footerSpan.textContent = `alive ${alive} · dead ${dead} · ${Math.round((alive / Math.max(1, alive + dead)) * 100)}% healthy`;
  };

  const stepCells = () => {
    for (let i = 0; i < CHECK_COUNT; i += 1) {
      if (states[i] === 'probe') setCell(i, settleCheckCell());
    }
    if (sweep !== null) {
      const column = sweep;
      for (let row = 0; row < CHECK_ROWS; row += 1) {
        setCell(row * CHECK_COLUMNS + column, 'probe');
      }
      sweep = column + 1 < CHECK_COLUMNS ? column + 1 : null;
    } else {
      for (let probes = 0; probes < 3; probes += 1) {
        setCell(Math.floor(Math.random() * CHECK_COUNT), 'probe');
      }
    }
    updateFooter();
  };

  const onClick = () => {
    if (isActive) {
      sweep = 0;
      return;
    }
    for (let i = 0; i < CHECK_COUNT; i += 1) setCell(i, settleCheckCell());
    updateFooter();
  };

  button.addEventListener('click', onClick);

  const stopObserver = observeAnimateInView(button, (active) => {
    isActive = active;
    window.clearInterval(timer);
    timer = 0;
    if (active) {
      timer = window.setInterval(stepCells, 110);
    }
  });

  return () => {
    window.clearInterval(timer);
    stopObserver();
    button.removeEventListener('click', onClick);
  };
}

export function mountRotateIllustration(button: HTMLElement): () => void {
  const groups = Array.from(button.querySelectorAll<SVGGElement>('.rot svg g'));
  const captionEnd = button.querySelector<HTMLElement>('.frame-cap > span:last-child');
  if (groups.length !== ROTATE_UPSTREAMS.length || !captionEnd) return () => {};

  let current = 0;
  let requests = 1;
  let timer = 0;

  const render = () => {
    groups.forEach((group, index) => {
      const on = index === current;
      const wire = group.querySelector('path');
      const rect = group.querySelector('rect');
      const text = group.querySelector('text');
      if (wire) wire.setAttribute('class', on ? 'rot-wire rot-wire-on' : 'rot-wire');
      if (rect) rect.setAttribute('class', on ? 'rot-node rot-node-on' : 'rot-node');
      if (text) text.setAttribute('class', on ? 'rot-text rot-text-on' : 'rot-text');
    });
    captionEnd.textContent = `request #${requests}`;
  };

  const next = () => {
    current = (current + 1) % ROTATE_UPSTREAMS.length;
    requests += 1;
    render();
  };

  button.addEventListener('click', next);

  const stopObserver = observeAnimateInView(button, (active) => {
    window.clearInterval(timer);
    timer = 0;
    if (active) {
      timer = window.setInterval(next, 1400);
    }
  });

  return () => {
    window.clearInterval(timer);
    stopObserver();
    button.removeEventListener('click', next);
  };
}

export function mountFeatures(section: HTMLElement): () => void {
  const cleanups: (() => void)[] = [];
  const scrape = section.querySelector<HTMLElement>('[data-ill="scrape"]');
  const check = section.querySelector<HTMLElement>('[data-ill="check"]');
  const rotate = section.querySelector<HTMLElement>('[data-ill="rotate"]');
  if (scrape) cleanups.push(mountScrapeIllustration(scrape));
  if (check) cleanups.push(mountCheckIllustration(check));
  if (rotate) cleanups.push(mountRotateIllustration(rotate));
  return () => {
    for (const cleanup of cleanups) cleanup();
  };
}
