/*
 * "How it works" illustration: imported provider routes and sources drift in from
 * the left, pass the checker, converge on a single rotating listener (:20000), and
 * fan out to two crawlers sharing that endpoint.
 * Click or tap to add a burst of new routes.
 */

import { onIdle, type IdleDeadlineLike } from './idle';

const ROW = 18;
const FONT = '400 12px "Geist Mono Variable", ui-monospace, monospace';
const LABEL_FONT = '400 12px "Geist Mono Variable", ui-monospace, monospace';
const SOURCE_GLYPHS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '.', ':'];
const ALIVE_RATIO = 0.62;
const MAX_PARTICLES = 420;
const WARM_UP_STEPS = 1500;

/* The section sits on --p-900; colours come from the maglane-frontend palette. */
const COLOR = {
  dim: 'rgba(249, 243, 240, 0.3)',
  cream: '#f9f3f0',
  gate: 'rgba(140, 200, 181, 0.5)',
  gateHot: '#f9f3f0',
  label: '#8cc8b5',
  dead: '#f8a5a5',
  out: 'rgba(249, 243, 240, 0.85)',
  box: '#12302a',
};

type Phase = 'source' | 'alive' | 'dead' | 'out';

interface Particle {
  x: number;
  y: number;
  y0: number;
  targetY: number;
  vx: number;
  vy: number;
  glyph: string;
  phase: Phase;
  alpha: number;
}

interface Scene {
  width: number;
  height: number;
  particles: Particle[];
  gateFlashes: Map<number, number>;
  endpointPulse: number;
  crawlerPulses: [number, number];
  nextCrawler: 0 | 1;
  spawnDebt: number;
  checked: number;
  alive: number;
}

/* Left edge of the .wrap content box, so labels line up with the heading. */
function contentEdge(width: number) {
  if (width < 640) return 20;
  if (width < 1024) return 32;
  return Math.max(48, Math.round((width - 1248) / 2));
}

function layout(scene: Scene) {
  const { width, height } = scene;
  const compact = width < 640;
  const edge = contentEdge(width);
  const centerY = Math.round((44 + height - 40) / 2 / ROW) * ROW;
  const laneOffset = compact ? 42 : 52;
  const crawlerBoxWidth = compact ? 64 : 82;
  const crawlerX = Math.max(
    Math.round(width * 0.84),
    Math.min(width - edge - crawlerBoxWidth / 2, Math.round(width * 0.88))
  );
  return {
    top: 44,
    bottom: height - 40,
    gateX: Math.round(width * (compact ? 0.34 : 0.39)),
    endpointX: Math.round(width * (compact ? 0.62 : 0.66)),
    crawlerX,
    crawlerBoxWidth,
    crawlerYs: [centerY + ROW / 2 - laneOffset, centerY + ROW / 2 + laneOffset] as const,
    centerY,
    edge,
    compact,
  };
}

function randomRow(scene: Scene) {
  const { top, bottom } = layout(scene);
  const rows = Math.max(1, Math.floor((bottom - top) / ROW));
  return top + Math.floor(Math.random() * rows) * ROW + ROW / 2;
}

function spawn(scene: Scene, x: number, y: number) {
  if (scene.particles.length >= MAX_PARTICLES) return;
  scene.particles.push({
    x,
    y,
    y0: y,
    targetY: y,
    vx: 48 + Math.random() * 60,
    vy: 0,
    glyph: SOURCE_GLYPHS[Math.floor(Math.random() * SOURCE_GLYPHS.length)]!,
    phase: 'source',
    alpha: 1,
  });
}

function burst(scene: Scene, x: number, y: number) {
  const { gateX, top, bottom } = layout(scene);
  const originX = Math.min(x, gateX - 24);
  for (let index = 0; index < 28; index += 1) {
    const rowY = Math.round((y + (Math.random() - 0.5) * 120 - ROW / 2) / ROW) * ROW + ROW / 2;
    spawn(
      scene,
      originX - Math.random() * 80,
      Math.min(bottom - ROW / 2, Math.max(top + ROW / 2, rowY))
    );
  }
}

function step(scene: Scene, dt: number) {
  const { gateX, endpointX, crawlerX, crawlerBoxWidth, crawlerYs, centerY } = layout(scene);
  const { width } = scene;
  const rate = Math.max(9, width / 70);

  scene.spawnDebt += dt * rate;
  while (scene.spawnDebt >= 1) {
    scene.spawnDebt -= 1;
    spawn(scene, -8 - Math.random() * 24, randomRow(scene));
  }

  for (const [row, life] of scene.gateFlashes) {
    const next = life - dt;
    if (next <= 0) scene.gateFlashes.delete(row);
    else scene.gateFlashes.set(row, next);
  }
  scene.endpointPulse = Math.max(0, scene.endpointPulse - dt);
  scene.crawlerPulses[0] = Math.max(0, scene.crawlerPulses[0] - dt);
  scene.crawlerPulses[1] = Math.max(0, scene.crawlerPulses[1] - dt);

  const survivors: Particle[] = [];
  const emitted: Particle[] = [];
  const outStart = endpointX + 34;
  const outEnd = crawlerX - crawlerBoxWidth / 2;

  for (const particle of scene.particles) {
    particle.x += particle.vx * dt;

    if (particle.phase === 'source' && particle.x >= gateX) {
      scene.checked += 1;
      scene.gateFlashes.set(Math.floor(particle.y / ROW), 0.25);
      if (Math.random() < ALIVE_RATIO) {
        scene.alive += 1;
        particle.phase = 'alive';
        particle.glyph = '■';
        particle.y0 = particle.y;
        particle.vx = Math.max(particle.vx, 70);
      } else {
        particle.phase = 'dead';
        particle.glyph = '×';
        particle.vx *= 0.35;
        particle.vy = 10 + Math.random() * 30;
      }
    }

    if (particle.phase === 'alive') {
      const progress = Math.min(1, (particle.x - gateX) / Math.max(1, endpointX - gateX));
      const eased = progress * progress * (3 - 2 * progress);
      particle.y = particle.y0 + (centerY + ROW / 2 - particle.y0) * eased;
      if (particle.x >= endpointX - 30) {
        scene.endpointPulse = 0.18;
        if (Math.random() < 0.55) {
          const lane = scene.nextCrawler;
          scene.nextCrawler = lane === 0 ? 1 : 0;
          emitted.push({
            x: outStart,
            y: centerY + ROW / 2,
            y0: centerY + ROW / 2,
            targetY: crawlerYs[lane],
            vx: 145,
            vy: 0,
            glyph: '─',
            phase: 'out',
            alpha: 1,
          });
        }
        continue;
      }
    }

    if (particle.phase === 'out') {
      const progress = Math.min(1, (particle.x - outStart) / Math.max(1, outEnd - outStart));
      const eased = progress * progress * (3 - 2 * progress);
      particle.y = particle.y0 + (particle.targetY - particle.y0) * eased;
      if (particle.x >= outEnd) {
        const lane = particle.targetY < centerY + ROW / 2 ? 0 : 1;
        scene.crawlerPulses[lane] = 0.16;
        continue;
      }
    }

    if (particle.phase === 'dead') {
      particle.vy += 140 * dt;
      particle.y += particle.vy * dt;
      particle.alpha -= dt * 0.6;
      if (particle.alpha <= 0) continue;
    }

    if (particle.x > width + 16) continue;
    survivors.push(particle);
  }

  scene.particles = survivors.concat(emitted);
}

function draw(context: CanvasRenderingContext2D, scene: Scene) {
  const { width, height } = scene;
  const { top, bottom, gateX, endpointX, crawlerX, crawlerBoxWidth, crawlerYs, centerY, edge, compact } =
    layout(scene);

  context.clearRect(0, 0, width, height);
  context.textBaseline = 'middle';

  // Labels
  context.font = LABEL_FONT;
  context.fillStyle = COLOR.label;
  context.textAlign = 'left';
  context.fillText(compact ? 'pool' : 'imports & sources', edge, 18);
  context.textAlign = 'center';
  context.fillText('checker', gateX, 18);
  context.fillText(compact ? 'listener' : 'rotating listener', endpointX, 18);
  context.fillText('crawlers', crawlerX, 18);

  // Checker gate
  context.font = FONT;
  for (let y = top; y + ROW <= bottom + 1; y += ROW) {
    const hot = scene.gateFlashes.has(Math.floor((y + ROW / 2) / ROW));
    context.fillStyle = hot ? COLOR.gateHot : COLOR.gate;
    context.fillText('┊', gateX, y + ROW / 2);
  }

  // Particles
  for (const particle of scene.particles) {
    context.globalAlpha = Math.max(0, particle.alpha);
    context.fillStyle =
      particle.phase === 'source'
        ? COLOR.dim
        : particle.phase === 'dead'
          ? COLOR.dead
          : particle.phase === 'out'
            ? COLOR.out
            : COLOR.cream;
    context.fillText(particle.glyph, Math.round(particle.x), Math.round(particle.y));
  }
  context.globalAlpha = 1;

  // Endpoint box
  const label = ':20000';
  const boxWidth = 68;
  const boxHeight = ROW + 10;
  const boxX = endpointX - boxWidth / 2;
  const boxY = centerY + ROW / 2 - boxHeight / 2;
  context.beginPath();
  context.roundRect(boxX + 0.5, boxY + 0.5, boxWidth - 1, boxHeight - 1, 7);
  context.fillStyle = scene.endpointPulse > 0 ? COLOR.cream : COLOR.box;
  context.fill();
  context.strokeStyle = COLOR.cream;
  context.lineWidth = 1;
  context.stroke();
  context.fillStyle = scene.endpointPulse > 0 ? COLOR.box : COLOR.cream;
  context.fillText(label, endpointX, centerY + ROW / 2 + 1);

  // Two crawler boxes sharing the listener
  const crawlerLabels = compact ? ['job-a', 'job-b'] : ['crawler-a', 'crawler-b'];
  crawlerYs.forEach((cy, index) => {
    const hot = scene.crawlerPulses[index]! > 0;
    const cx = crawlerX - crawlerBoxWidth / 2;
    const topY = cy - boxHeight / 2;
    context.beginPath();
    context.roundRect(cx + 0.5, topY + 0.5, crawlerBoxWidth - 1, boxHeight - 1, 7);
    context.fillStyle = hot ? COLOR.cream : COLOR.box;
    context.fill();
    context.strokeStyle = hot ? COLOR.cream : COLOR.gate;
    context.lineWidth = 1;
    context.stroke();
    context.fillStyle = hot ? COLOR.box : COLOR.cream;
    context.fillText(crawlerLabels[index]!, crawlerX, cy + 1);
  });

  // Counter
  context.font = LABEL_FONT;
  context.textAlign = 'left';
  context.fillStyle = COLOR.label;
  const counter = `checked ${scene.checked.toLocaleString('en-US')}  ·  alive ${scene.alive.toLocaleString('en-US')}`;
  context.fillText(counter, edge, height - 18);
}

export function mountFlockCanvas(container: HTMLElement): () => void {
  const canvas = container.querySelector('canvas');
  const context = canvas?.getContext('2d');
  if (!canvas || !context) return () => {};

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const scene: Scene = {
    width: 0,
    height: 0,
    particles: [],
    gateFlashes: new Map(),
    endpointPulse: 0,
    crawlerPulses: [0, 0],
    nextCrawler: 0,
    spawnDebt: 0,
    checked: 0,
    alive: 0,
  };

  let frame = 0;
  let last = 0;
  let visible = false;
  let nearViewport = false;
  let warmed = false;
  let warmSteps = 0;
  let cancelIdleWarmUp: (() => void) | null = null;
  let destroyed = false;

  /** Match the canvas to the container. Returns false while it has no size. */
  const applySize = () => {
    const box = container.getBoundingClientRect();
    if (box.width < 1 || box.height < 1) return false;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(box.width);
    const height = Math.round(box.height);
    const cw = Math.round(box.width * ratio);
    const ch = Math.round(box.height * ratio);
    if (scene.width === width && scene.height === height && canvas.width === cw && canvas.height === ch) {
      return true;
    }
    scene.width = width;
    scene.height = height;
    canvas.width = cw;
    canvas.height = ch;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (warmed) draw(context, scene);
    return true;
  };

  // Pre-fill the stage so the first paint is not empty. Normally this runs in
  // idle slices well before the section scrolls in; finishWarmUp completes
  // whatever is left if the canvas is needed sooner.
  const finishWarmUp = () => {
    cancelIdleWarmUp?.();
    cancelIdleWarmUp = null;
    for (; warmSteps < WARM_UP_STEPS; warmSteps += 1) step(scene, 1 / 60);
    warmed = true;
    draw(context, scene);
  };

  const warmUpInIdle = (deadline: IdleDeadlineLike) => {
    cancelIdleWarmUp = null;
    if (destroyed || warmed) return;
    if (!applySize()) return; // No size yet; resize() warms up on demand.
    while (warmSteps < WARM_UP_STEPS && deadline.timeRemaining() > 2) {
      const sliceEnd = Math.min(WARM_UP_STEPS, warmSteps + 50);
      for (; warmSteps < sliceEnd; warmSteps += 1) step(scene, 1 / 60);
    }
    if (warmSteps >= WARM_UP_STEPS) finishWarmUp();
    else cancelIdleWarmUp = onIdle(warmUpInIdle);
  };

  const resize = () => {
    if (destroyed || !nearViewport) return;
    if (!applySize()) return;
    if (!warmed) finishWarmUp();
  };

  const tick = (time: number) => {
    const dt = last ? Math.min(0.05, (time - last) / 1000) : 1 / 60;
    last = time;
    step(scene, dt);
    draw(context, scene);
    frame = requestAnimationFrame(tick);
  };

  const start = () => {
    if (frame || reducedMotion.matches || !visible || document.hidden) return;
    if (!warmed) resize();
    last = 0;
    frame = requestAnimationFrame(tick);
  };

  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };

  const onPointerDown = (event: PointerEvent) => {
    if (!warmed) {
      nearViewport = true;
      resize();
    }
    const box = container.getBoundingClientRect();
    burst(scene, event.clientX - box.left, event.clientY - box.top);
    if (reducedMotion.matches) {
      for (let index = 0; index < 240; index += 1) step(scene, 1 / 60);
      draw(context, scene);
    }
  };

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);

  const nearObserver = new IntersectionObserver(
    ([entry]) => {
      if (entry?.isIntersecting) {
        nearViewport = true;
        resize();
        nearObserver.disconnect();
      }
    },
    { rootMargin: '80px 0px' }
  );
  nearObserver.observe(container);

  const visibilityObserver = new IntersectionObserver(([entry]) => {
    visible = Boolean(entry?.isIntersecting);
    if (visible) {
      nearViewport = true;
      start();
    } else {
      stop();
    }
  });
  visibilityObserver.observe(container);

  const onVisibility = () => (document.hidden ? stop() : start());
  const onMotion = () => (reducedMotion.matches ? stop() : start());
  document.addEventListener('visibilitychange', onVisibility);
  reducedMotion.addEventListener('change', onMotion);
  container.addEventListener('pointerdown', onPointerDown);
  document.fonts?.ready.then(() => {
    if (!destroyed && warmed) draw(context, scene);
  });
  if (!warmed) cancelIdleWarmUp = onIdle(warmUpInIdle);

  return () => {
    destroyed = true;
    cancelIdleWarmUp?.();
    stop();
    resizeObserver.disconnect();
    nearObserver.disconnect();
    visibilityObserver.disconnect();
    document.removeEventListener('visibilitychange', onVisibility);
    reducedMotion.removeEventListener('change', onMotion);
    container.removeEventListener('pointerdown', onPointerDown);
  };
}
