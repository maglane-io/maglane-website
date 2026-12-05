/*
 * Hero backdrop: a dithered pixel-art dusk over a moonlit valley, in the
 * maglane-frontend green scale. Telegraph wires carry packets of light between
 * receding poles, birds perch, bob, hop and scatter on click, lake reeds nod
 * in the breeze, and hillside cottages glow quietly across the horizon.
 *
 * Shading is worked out in "levels" on the RAMP below (0 = darkest, 12 =
 * cream). The scene renders into a buffer of indices into PALETTE, which adds
 * SHADES - 1 in-between colours per step so ordered dithering only ever mixes
 * near-identical shades and gradients stay soft, followed by a pair of
 * dedicated accent indices for warm cottage windows.
 * It has no DOM dependencies; HeroScene.tsx paints the buffer onto a canvas.
 */

/** Dark-to-light ramp: a deep shade, the --p-950…--p-50 scale, then cream. */
const RAMP = [
  '#0b1d18',
  '#12302a',
  '#183e31',
  '#205241',
  '#27634d',
  '#2e755a',
  '#348566',
  '#4a9d83',
  '#61b399',
  '#8cc8b5',
  '#b8ddd1',
  '#e3f2ec',
  '#f9f3f0',
];

const SHADES = 4;

function expandRamp(ramp: string[]) {
  const rgb = ramp.map((hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)));
  const colours: string[] = [];
  for (let step = 0; step < rgb.length - 1; step += 1) {
    for (let shade = 0; shade < SHADES; shade += 1) {
      const t = shade / SHADES;
      const mixed = rgb[step]!.map((channel, c) => Math.round(channel + (rgb[step + 1]![c]! - channel) * t));
      colours.push(`#${mixed.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`);
    }
  }
  colours.push(ramp[ramp.length - 1]!);
  return colours;
}

const RAMP_PALETTE = expandRamp(RAMP);
/** Brightest ramp level. */
const TOP = RAMP.length - 1;
const TOP_SHADE = RAMP_PALETTE.length - 1;
/** Poles further away than this (depth < 0.42) skip insulator flashes. */
const FLASH_DEPTH = 0.42;
/** Playback rate of the moon's reflection on the lake. */
const LAKE_RIPPLE_SPEED = 0.35;

/* Dedicated accent indices appended after the dithered green-to-cream ramp. */
const ACCENTS = [
  '#b89a64', // 0: dim cottage window
  '#f2d38a', // 1: warm lit cottage window
];

export const PALETTE = [...RAMP_PALETTE, ...ACCENTS];

const ACCENT_WINDOW_DIM = TOP_SHADE + 1;
const ACCENT_WINDOW_BRIGHT = TOP_SHADE + 2;

/** Palette index of a ramp level. */
const shade = (level: number) => Math.min(TOP_SHADE, Math.max(0, Math.round(level * SHADES)));
/** --p-900, the background of the section below the hero. */
const BOTTOM_LEVEL = 2;
const FADE_ROWS = 16;
/* Behind the hero text the scene dims toward --p-950 and loses its stars and
 * most of its clouds, fading back in over CALM_FALLOFF pixels. */
const CALM_LEVEL = 1;
const CALM_DIM = 0.4;
const CALM_CLOUDS = 0.78;
const CALM_FALLOFF = 24;

const BAYER = Float32Array.from(
  [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5],
  (value) => (value + 0.5) / 16
);
const TRAIL = Uint8Array.from([TOP, 10, 8, 6, 4.5], shade);
const HALO_COL = shade(6.5);
const STAR_CEIL = shade(3);
const SILHOUETTE = shade(1);

/* ----------------------------------------------------------------- sprites */

interface Sprite {
  w: number;
  h: number;
  /** Sprite pixel that sits on the bird's position. */
  ax: number;
  ay: number;
  px: Int8Array;
}

const INK: Record<string, number> = { k: 0, d: 1, g: 5, w: TOP, s: 10 };

function sprite(rows: string[], ax: number, ay: number): Sprite {
  const h = rows.length;
  const w = Math.max(...rows.map((row) => row.length));
  const px = new Int8Array(w * h).fill(-1);
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x += 1) {
      const level = INK[row[x]!];
      if (level !== undefined) px[y * w + x] = shade(level);
    }
  });
  return { w, h, ax, ay, px };
}

/* Facing right: black head and chest, white belly and shoulder patch, a dark
 * green-glossed wing and a long tail. The anchor is where the feet grip. */
export const PERCHED = sprite(
  [
    '..........kk..',
    '.........kkkk.',
    '.........kkkkk',
    '.........kkk..',
    '.......wwkkk..',
    '.....dwwwkkk..',
    '...dgddwwwwk..',
    '.dgdd..wwwk...',
    'dd......k.k...',
    'd.............',
  ],
  9,
  8
);

/* Tail cocked higher (perched balance flick). */
const PERCHED_TAIL_UP = sprite(
  [
    '..........kk..',
    '.........kkkk.',
    '.........kkkkk',
    '.........kkk..',
    'd......wwkkk..',
    '.dd..dwwwkkk..',
    '..dgdddwwwwk..',
    '....gd.wwwk...',
    '........k.k...',
    '..............',
  ],
  9,
  8
);

/* Head tilted slightly up with beak lifted as if calling. */
const PERCHED_CHIRP = sprite(
  [
    '..........kkk.',
    '.........kkkkk',
    '.........kkkk.',
    '.........kkk..',
    '.......wwkkk..',
    '.....dwwwkkk..',
    '...dgddwwwwk..',
    '.dgdd..wwwk...',
    'dd......k.k...',
    'd.............',
  ],
  9,
  8
);

/* Head tucked down preening shoulder feathers. */
const PERCHED_PREEN = sprite(
  [
    '..............',
    '..............',
    '........kkk...',
    '.......kkkkk..',
    '.......wwkkk..',
    '.....dwwwwkk..',
    '...dgddwwwwk..',
    '.dgdd..wwwk...',
    'dd......k.k...',
    'd.............',
  ],
  9,
  8
);

export const FLYING = [
  // High upstroke
  sprite(
    [
      '.......ww.......',
      '......wwd.......',
      '......wdd.......',
      '.......dd.....kk',
      'ddgddkkkwwkkkkkk',
      '.......kwwwkk...',
    ],
    8,
    4
  ),
  // Mid glide / level wings
  sprite(
    [
      '................',
      '................',
      '......wwd.....kk',
      'ddgddkkkwwkkkkkk',
      '.......kwwwkk...',
      '................',
    ],
    8,
    3
  ),
  // Low downstroke
  sprite(
    [
      'ddgddkkkwwkkkkkk',
      '.......kwwwkk...',
      '.......dd.......',
      '......wdd.......',
      '......ww........',
    ],
    8,
    0
  ),
  // Mid recovery
  sprite(
    [
      '................',
      '.......ww.......',
      '......wdd.....kk',
      'ddgddkkkwwkkkkkk',
      '.......kwwwkk...',
      '................',
    ],
    8,
    3
  ),
];

/* ------------------------------------------------------------------ random */

function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(x: number, y: number, seed: number) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const smoothstep = (edge0: number, edge1: number, value: number) =>
  smooth(clamp((value - edge0) / (edge1 - edge0), 0, 1));

function noise1(x: number, seed: number) {
  const i = Math.floor(x);
  const f = smooth(x - i);
  return hash(i, 0, seed) * (1 - f) + hash(i + 1, 0, seed) * f;
}

interface PeriodicXTable {
  x0: Int16Array;
  x1: Int16Array;
  fx: Float32Array;
  row: Float32Array;
  period: number;
}

function makePeriodicXTable(width: number, period: number): PeriodicXTable {
  const x0 = new Int16Array(width);
  const x1 = new Int16Array(width);
  const fx = new Float32Array(width);
  for (let x = 0; x < width; x += 1) {
    const u = (x / width) * period;
    const ix = Math.floor(u);
    const wrapped = ((ix % period) + period) % period;
    x0[x] = wrapped;
    x1[x] = (wrapped + 1) % period;
    fx[x] = smooth(u - ix);
  }
  return { x0, x1, fx, row: new Float32Array(period), period };
}

function fillPeriodicRow(table: PeriodicXTable, yScaled: number, seed: number) {
  const iy = Math.floor(yScaled);
  const fy = smooth(yScaled - iy);
  const invFy = 1 - fy;
  const { period, row } = table;
  for (let k = 0; k < period; k += 1) {
    row[k] = hash(k, iy, seed) * invFy + hash(k, iy + 1, seed) * fy;
  }
}

function ridge1(x: number, seed: number) {
  return 1 - Math.abs(noise1(x, seed) * 2 - 1);
}

function alpinePeak(u: number, center: number, halfWidth: number, height: number) {
  const d = Math.abs(u - center) / halfWidth;
  if (d >= 1) return 0;
  return height * Math.pow(1 - d, 1.35);
}

/** Asymmetric mountain peak: sharp alpine climb on the left, sweeping curve on the right. */
function hybridSummit(u: number, summitU: number, leftSpan: number, rightSigmaSq: number, height: number) {
  if (u <= summitU) {
    const d = (summitU - u) / leftSpan;
    if (d >= 1) return 0;
    return height * Math.pow(1 - d, 1.35);
  }
  return height * Math.exp(-((u - summitU) ** 2) / rightSigmaSq);
}

/* ------------------------------------------------------------------- scene */

interface Star {
  i: number;
  level: number;
  phase: number;
  rate: number;
  /** Behind or next to the hero copy, where it would hurt legibility. */
  hidden: boolean;
}

/** A rectangle in art pixels. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Slot {
  x: number;
  y: number;
  wire: number;
  taken: boolean;
}

type BirdState = 'perched' | 'arriving' | 'leaving' | 'passing' | 'hopping';
type BirdPose = 'idle' | 'tail' | 'chirp' | 'preen';

interface Bird {
  state: BirdState;
  pose: BirdPose;
  poseTimer: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  phase: number;
  slot: Slot | null;
  /** Seconds until a perched bird turns around or acts. */
  turn: number;
  /** Seconds until a perched bird considers hopping or flying off. */
  restless: number;
  baseY: number;
  hopFromX: number;
  hopFromY: number;
  hopProgress: number;
}

interface Pulse {
  wire: number;
  pos: number;
  speed: number;
  bright: boolean;
}

interface Insulator {
  x: number;
  y: number;
  wire: number;
  wirePos: number;
  flash: number;
}

interface GrassBlade {
  x: number;
  y: number;
  h: number;
  phase: number;
  level: number;
  /** Lake-edge reed; only these sway, so the meadow strip stays still. */
  reed: boolean;
}

interface CottageWindow {
  x: number;
  y: number;
  phase: number;
  rate: number;
  bright: boolean;
}

interface Chimney {
  x: number;
  y: number;
  phase: number;
}

interface DistantBird {
  x: number;
  y: number;
  vx: number;
  baseY: number;
  phase: number;
}

interface WaterBounds {
  startX: number;
  endX: number;
  top: Int16Array;
  bottom: Int16Array;
}

export interface Scene {
  width: number;
  height: number;
  /** Final palette index per pixel, refreshed by renderScene. */
  idx: Uint8Array;
  /** Pre-dithered static base + calm buffer copied each frame before dynamic layers. */
  staticIdx: Uint8Array;
  staticBaked: boolean;
  base: Float32Array;
  cloudTex: Float32Array;
  cloudGain: Float32Array;
  highCloudTex: Float32Array;
  highCloudGain: Float32Array;
  mistTex: Float32Array;
  mistGain: Float32Array;
  /** 1 behind the hero text, fading to 0 around it. */
  calm: Float32Array;
  cloudTop: number;
  cloudRows: number;
  highCloudTop: number;
  highCloudRows: number;
  mistTop: number;
  mistRows: number;
  overlayAt: Int32Array;
  overlayLevel: Uint8Array;
  stars: Star[];
  wires: Int16Array[];
  /** Perspective depth (1 = nearest pole) at each wire point. */
  wireDepth: Float32Array[];
  insulators: Insulator[];
  junctionLed: { x: number; y: number; flash: number } | null;
  slots: Slot[];
  birds: Bird[];
  distantBirds: DistantBird[];
  pulses: Pulse[];
  grass: GrassBlade[];
  windows: CottageWindow[];
  chimneys: Chimney[];
  water: WaterBounds;
  moonX: number;
  moonY: number;
  birdTarget: number;
  /** Rows below the hero text where passing birds fly. */
  flyBand: [number, number];
  horizon: number;
  time: number;
  cloudShift: number;
  highCloudShift: number;
  mistShift: number;
  nextPulse: number;
  nextPass: number;
  nextArrival: number;
  nextDistantFlock: number;
  random: () => number;
}

function fillStaticBase(
  width: number,
  height: number,
  horizon: number,
  moonX: number,
  moonY: number,
  moonR: number,
  seed: number,
  frontTop: Int16Array,
  midTop: Int16Array,
  farTop: Int16Array,
  waterTop: Int16Array,
  waterBottom: Int16Array,
  base: Float32Array,
  skyMask: Uint8Array,
  farMask: Uint8Array
) {
  const exp15 = new Float32Array(width);
  const exp16 = new Float32Array(width);
  const exp18 = new Float32Array(width);
  const exp20 = new Float32Array(width);
  const exp22 = new Float32Array(width);
  const exp35 = new Float32Array(width);
  const farBaseX = new Float32Array(width);
  const farRimX = new Float32Array(width);
  const hazeX = new Float32Array(width);
  for (let x = 0; x < width; x += 1) {
    const toMoon = Math.abs(x - moonX);
    exp15[x] = Math.exp(-toMoon / (width * 0.15));
    exp16[x] = Math.exp(-toMoon / (width * 0.16));
    exp18[x] = Math.exp(-toMoon / (width * 0.18));
    exp20[x] = Math.exp(-toMoon / (width * 0.2));
    exp22[x] = Math.exp(-toMoon / (width * 0.22));
    exp35[x] = Math.exp(-toMoon / (width * 0.35));
    hazeX[x] = 2.15 * exp22[x]! + 0.35;

    const u = x / width;
    const slope = (farTop[Math.min(width - 1, x + 2)]! - farTop[Math.max(0, x - 2)]!) / 4;
    const a1FacetZone = 1 - smoothstep(0.61, 0.7, u);
    const litFace =
      slope > 0.08
        ? clamp(slope * (0.9 + 0.4 * a1FacetZone), 0, 1.35) * (0.28 + 0.72 * exp35[x]!)
        : 0;
    const shadowFace = slope < -0.1 ? clamp(slope * (0.52 * a1FacetZone + 0.12), -0.5, 0) : 0;
    farBaseX[x] = 2.42 + 1.3 * exp16[x]! + litFace + shadowFace;
    const leftCatch = x < width * 0.13 ? 0.5 : 0;
    const rimScale = 0.32 + 0.68 * smoothstep(width * 0.42, width * 0.7, x);
    farRimX[x] = (0.55 + 0.58 * exp20[x]!) * rimScale + leftCatch;
  }

  const inv24 = 1 / 24;
  const inv18 = 1 / 18;
  const inv16 = 1 / 16;
  const inv32 = 1 / 32;
  const inv11 = 1 / 11;
  const inv3p2 = 1 / 3.2;
  const ringTarget = moonR * 2.1;

  for (let y = 0; y < height; y += 1) {
    const t = clamp(y / horizon, 0, 1);
    const sky = 0.85 + 3.7 * Math.pow(t, 2.05);
    const nearHorizon = Math.exp(-Math.max(0, horizon - y) / 14);
    const fade = smoothstep(height - FADE_ROWS, height - 3, y);
    const dyRaw = y - moonY;
    const dyScaled = dyRaw * 1.12;
    const dyScaledSq = dyScaled * dyScaled;
    const row = y * width;

    for (let x = 0; x < width; x += 1) {
      const i = row + x;
      let value: number;
      const ft = frontTop[x]!;
      const mt = midTop[x]!;

      if (y >= ft) {
        const depthInGround = Math.min(1, (y - ft) * inv18);
        value = 1.45 - 0.15 * depthInGround + 0.32 * (noise1(x / 3 + y * 7.3, seed + 6) - 0.5);
        if (y === ft) value += 0.25 + 0.38 * exp22[x]!;
      } else if (y >= mt) {
        const depthFade = Math.min(1, (y - mt) * inv16);
        value = 2.15 + 0.65 * exp15[x]! - 0.35 * depthFade;
        if (y === mt) value += 0.42 + 0.35 * exp18[x]!;
      } else if (y >= waterTop[x]! && y < waterBottom[x]!) {
        const wt = clamp((y - waterTop[x]!) / Math.max(1, waterBottom[x]! - waterTop[x]!), 0, 1);
        value = 1.15 + 0.45 * (1 - wt) + 1.05 * exp15[x]! * (0.45 + 0.55 * (1 - wt));
      } else if (y >= farTop[x]!) {
        const depthFade = Math.min(1, (y - farTop[x]!) * inv24);
        value = farBaseX[x]! - 0.3 * depthFade;
        if (y === farTop[x]) value += farRimX[x]!;
        farMask[i] = 1;
      } else {
        const dx = x - moonX;
        const distance = Math.sqrt(dx * dx + dyScaledSq);
        let glow = 2.55 * Math.exp(-distance * inv32);
        if (distance < 115) {
          glow += 1.85 * Math.exp(-distance * inv11);
          const ringDiff = Math.abs(distance - ringTarget);
          if (ringDiff < 32) {
            const toUpperLeft = ((-dx - dyRaw) * Math.SQRT1_2) / (distance > 1 ? distance : 1);
            const ringArc = smoothstep(-0.1, 0.7, toUpperLeft);
            if (ringArc > 0) glow += ringArc * 0.65 * Math.exp(-ringDiff * inv3p2);
          }
        }
        value = sky + 0.8 * glow + hazeX[x]! * nearHorizon;
        if (distance <= moonR) {
          const crater =
            (dx + 2) ** 2 + (dyRaw + 1) ** 2 <= 2.4 ||
            (dx - 2.3) ** 2 + (dyRaw - 2) ** 2 <= 1.5 ||
            (dx + 0.5) ** 2 + (dyRaw - 2.5) ** 2 <= 1.1;
          const limb = distance > moonR - 1.1 && dx < 0 && dyRaw > 0 ? 0.55 : 0;
          value = crater ? TOP - 0.75 : TOP - limb;
        }
        skyMask[i] = 1;
      }

      base[i] = value + (BOTTOM_LEVEL - value) * fade;
    }
  }
}

function fillCloudLayer2(
  width: number,
  topY: number,
  rows: number,
  fadeEndY: number,
  fadeSpan: number,
  moonX: number,
  moonY: number,
  invMoonDecay: number,
  gainBase: number,
  gainMoon: number,
  sideBase: number,
  sideSpan: number,
  sideEdge0: number,
  sideEdge1: number,
  t1: PeriodicXTable,
  t2: PeriodicXTable,
  yDiv1: number,
  yDiv2: number,
  w1: number,
  w2: number,
  seed1: number,
  seed2: number,
  sEdge0: number,
  sEdge1: number,
  skyMask: Uint8Array,
  tex: Float32Array,
  gain: Float32Array
) {
  const sideX = new Float32Array(width);
  for (let x = 0; x < width; x += 1) {
    sideX[x] = sideBase + sideSpan * smoothstep(sideEdge0, sideEdge1, x);
  }
  const { x0: x0a, x1: x1a, fx: fxa, row: rowA } = t1;
  const { x0: x0b, x1: x1b, fx: fxb, row: rowB } = t2;
  const invSmooth = 1 / (sEdge1 - sEdge0);

  for (let row = 0; row < rows; row += 1) {
    const y = topY + row;
    const band = smoothstep(topY, topY + 16, y) * (1 - smoothstep(fadeEndY - fadeSpan, fadeEndY, y));
    fillPeriodicRow(t1, y / yDiv1, seed1);
    fillPeriodicRow(t2, y / yDiv2, seed2);
    const dySq = (y - moonY) * (y - moonY);
    const dstRow = row * width;
    const skyRow = y * width;
    for (let x = 0; x < width; x += 1) {
      const f1 = fxa[x]!;
      const n1 = rowA[x0a[x]!]! * (1 - f1) + rowA[x1a[x]!]! * f1;
      const f2 = fxb[x]!;
      const n2 = rowB[x0b[x]!]! * (1 - f2) + rowB[x1b[x]!]! * f2;
      const n = w1 * n1 + w2 * n2;
      const u = (n - sEdge0) * invSmooth;
      tex[dstRow + x] = u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);

      if (band <= 0 || !skyMask[skyRow + x]) continue;
      const dx = x - moonX;
      const distance = Math.sqrt(dx * dx + dySq);
      gain[dstRow + x] = band * sideX[x]! * (gainBase + gainMoon * Math.exp(-distance * invMoonDecay));
    }
  }
}

function fillCloudLayer3(
  width: number,
  topY: number,
  rows: number,
  horizon: number,
  moonX: number,
  moonY: number,
  seed: number,
  skyMask: Uint8Array,
  tex: Float32Array,
  gain: Float32Array
) {
  const p1 = Math.max(2, Math.round(width / 66));
  const t1 = makePeriodicXTable(width, p1);
  const t2 = makePeriodicXTable(width, p1 * 2);
  const t4 = makePeriodicXTable(width, p1 * 4);
  const sideX = new Float32Array(width);
  for (let x = 0; x < width; x += 1) {
    sideX[x] = 0.24 + 0.76 * smoothstep(width * 0.16, width * 0.68, x);
  }
  const inv42 = 1 / 42;
  const invSmooth = 1 / (0.78 - 0.51);
  const { x0: x0a, x1: x1a, fx: fxa, row: rowA } = t1;
  const { x0: x0b, x1: x1b, fx: fxb, row: rowB } = t2;
  const { x0: x0c, x1: x1c, fx: fxc, row: rowC } = t4;

  for (let row = 0; row < rows; row += 1) {
    const y = topY + row;
    const band = smoothstep(topY, topY + 16, y) * (1 - smoothstep(horizon - 18, horizon - 4, y));
    fillPeriodicRow(t1, y / 5.2, seed + 10);
    fillPeriodicRow(t2, y / 2.6, seed + 11);
    fillPeriodicRow(t4, y / 1.4, seed + 12);
    const dySq = (y - moonY) * (y - moonY);
    const dstRow = row * width;
    const skyRow = y * width;
    for (let x = 0; x < width; x += 1) {
      const f1 = fxa[x]!;
      const n1 = rowA[x0a[x]!]! * (1 - f1) + rowA[x1a[x]!]! * f1;
      const f2 = fxb[x]!;
      const n2 = rowB[x0b[x]!]! * (1 - f2) + rowB[x1b[x]!]! * f2;
      const f4 = fxc[x]!;
      const n4 = rowC[x0c[x]!]! * (1 - f4) + rowC[x1c[x]!]! * f4;
      const n = 0.52 * n1 + 0.31 * n2 + 0.17 * n4;
      const u = (n - 0.51) * invSmooth;
      tex[dstRow + x] = u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);

      if (band <= 0 || !skyMask[skyRow + x]) continue;
      const dx = x - moonX;
      const distance = Math.sqrt(dx * dx + dySq);
      gain[dstRow + x] = band * sideX[x]! * (1.15 + 3.4 * Math.exp(-distance * inv42));
    }
  }
}

function fillMistLayer(
  width: number,
  mistTop: number,
  mistRows: number,
  moonX: number,
  seed: number,
  farTop: Int16Array,
  midTop: Int16Array,
  frontTop: Int16Array,
  farMask: Uint8Array,
  mistTex: Float32Array,
  mistGain: Float32Array
) {
  const pMist = Math.max(2, Math.round(width / 56));
  const t1 = makePeriodicXTable(width, pMist);
  const t2 = makePeriodicXTable(width, pMist * 2);
  const mistMoonX = new Float32Array(width);
  for (let x = 0; x < width; x += 1) {
    mistMoonX[x] = 0.45 + 0.75 * Math.exp(-Math.abs(x - moonX) / (width * 0.26));
  }
  const inv28 = 1 / 28;
  const invSmooth = 1 / (0.82 - 0.45);
  const { x0: x0a, x1: x1a, fx: fxa, row: rowA } = t1;
  const { x0: x0b, x1: x1b, fx: fxb, row: rowB } = t2;

  for (let row = 0; row < mistRows; row += 1) {
    const y = mistTop + row;
    fillPeriodicRow(t1, y / 4.0, seed + 30);
    fillPeriodicRow(t2, y / 2.2, seed + 31);
    const dstRow = row * width;
    const imgRow = y * width;
    for (let x = 0; x < width; x += 1) {
      const f1 = fxa[x]!;
      const n1 = rowA[x0a[x]!]! * (1 - f1) + rowA[x1a[x]!]! * f1;
      const f2 = fxb[x]!;
      const n2 = rowB[x0b[x]!]! * (1 - f2) + rowB[x1b[x]!]! * f2;
      const n = 0.65 * n1 + 0.35 * n2;
      const u = (n - 0.45) * invSmooth;
      mistTex[dstRow + x] = u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);

      if (y < farTop[x]! + 2 || y >= frontTop[x]! - 1) continue;
      const dv = y - (midTop[x]! - 2);
      const vertical = Math.exp(-(dv * dv) * inv28);
      mistGain[dstRow + x] = vertical * mistMoonX[x]! * (farMask[imgRow + x] ? 0.9 : 0.45);
    }
  }
}

export function createScene(width: number, height: number, seed = 7): Scene {
  const random = mulberry32(seed);
  const size = width * height;
  const compact = width < 200;
  const horizon = height - (compact ? 50 : 52);
  const moonX = Math.round(width * (compact ? 0.77 : 0.81));
  const moonY = horizon - (compact ? 27 : 29);
  const moonR = compact ? 6 : 7;

  /* Terrain profiles: sculpted far alpine range, mid forest ridge, flat valley lake, near meadow. */
  const farTop = new Int16Array(width);
  const midTop = new Int16Array(width);
  const frontTop = new Int16Array(width);
  const waterStartX = Math.round(width * (compact ? 0.42 : 0.44));
  const waterEndX = width - 1;
  const waterLevel = Math.round(height - (compact ? 31 : 33));
  const waterTop = new Int16Array(width);
  const waterBottom = new Int16Array(width);

  for (let x = 0; x < width; x += 1) {
    // Framed glacial valley: sharp far-left peak, clear saddle under the install note,
    // faceted alpine climb on the big mountain, and sweeping moonlit right massif.
    const u = x / width;
    const moonNotch = 1 - 0.84 * Math.exp(-((u - 0.81) ** 2) / 0.0075);
    const cShoulder = (compact ? 11 : 15) * Math.exp(-((u - 0.72) ** 2) / 0.0065) * moonNotch;
    const cRightSlope = (compact ? 11 : 15) * Math.exp(-((u - 0.95) ** 2) / 0.014);
    const rightBlend = smoothstep(0.6, 0.7, u);
    const leftPeak =
      alpinePeak(u, 0.045, 0.13, compact ? 17 : 24) +
      alpinePeak(u, 0.12, 0.08, compact ? 7 : 10);
    const bigMountain = hybridSummit(u, 0.62, 0.17, 0.012, compact ? 21 : 28) * moonNotch;
    const a1Crag =
      (5.2 * ridge1(x / 14, seed + 1) + 2.4 * ridge1(x / 7, seed + 2)) *
      (0.2 + 0.8 * clamp((leftPeak + bigMountain) / 16, 0, 1)) *
      (1 - rightBlend * 0.55);
    const cCrag = (5.5 * ridge1(x / 14, seed + 7) + 2.2 * noise1(x / 8, seed + 8)) * rightBlend;
    const floor = 2.4 * noise1(x / 38, seed + 9);
    farTop[x] = Math.round(
      horizon - 1 - leftPeak - bigMountain - cShoulder - cRightSlope - (a1Crag + cCrag) * moonNotch - floor
    );

    // Mid ridge slopes smoothly down below `waterLevel` on the right half so the lake emerges organically.
    const lakeBasin = smoothstep(waterStartX - 6, waterStartX + (compact ? 18 : 30), x) * (compact ? 22 : 24);
    const farShoreRise = smoothstep(width * 0.92, width + 8, x) * 5;
    midTop[x] = Math.round(
      height - (compact ? 39 : 41) - 5.5 * noise1(x / 66, seed + 3) - 2.5 * noise1(x / 19, seed + 4) + lakeBasin - farShoreRise
    );

    // Near meadow dips slightly along the lakefront so the water opens cleanly under the moon.
    const shoreDip = smoothstep(waterStartX, width * 0.82, x) * 3;
    frontTop[x] = Math.round(height - (compact ? 19 : 21) - 3 * noise1(x / 48, seed + 5) + shoreDip);

    // Water occupies the band between `waterLevel` and `min(midTop, frontTop)` wherever `midTop` dips below `waterLevel`.
    const lakeFloor = Math.min(midTop[x]!, frontTop[x]!);
    if (x >= waterStartX - 10 && lakeFloor > waterLevel) {
      waterTop[x] = waterLevel;
      waterBottom[x] = lakeFloor;
    } else {
      waterTop[x] = frontTop[x]!;
      waterBottom[x] = frontTop[x]!;
    }
  }

  /* Static shading. */
  const base = new Float32Array(size);
  const skyMask = new Uint8Array(size);
  const farMask = new Uint8Array(size);
  fillStaticBase(
    width,
    height,
    horizon,
    moonX,
    moonY,
    moonR,
    seed,
    frontTop,
    midTop,
    farTop,
    waterTop,
    waterBottom,
    base,
    skyMask,
    farMask
  );

  /* Helper to stamp silhouette terrain flora into `base`. */
  const plant = (x: number, y: number, level: number) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const i = y * width + x;
    const fade = smoothstep(height - FADE_ROWS, height - 3, y);
    base[i] = level + (BOTTOM_LEVEL - level) * fade;
    skyMask[i] = 0;
  };

  /* Clustered distant treeline silhouettes along lower slopes (skipping rocky peaks above treeline). */
  for (let x = 3; x < width - 3; x += 3 + Math.floor(random() * 5)) {
    if (horizon - farTop[x]! > 13) continue;
    // Group into natural wooded patches with open moorland clearings between them.
    if (noise1(x / 18, seed + 40) < 0.42 || random() < 0.35) continue;
    const tall = 2 + Math.floor(random() * 3);
    const foot = farTop[x]! + 1;
    const farLit = 2.4 + 1.05 * Math.exp(-Math.abs(x - moonX) / (width * 0.16));
    for (let row = 0; row < tall; row += 1) {
      const half = row === 0 ? 0 : Math.min(2, Math.floor((row + 1) * 0.6));
      for (let dx = -half; dx <= half; dx += 1) {
        plant(x + dx, foot - tall + row, farLit);
      }
    }
  }

  /* Hillside cottages tucked along the left-to-center mid ridge. */
  const windows: CottageWindow[] = [];
  const chimneys: Chimney[] = [];
  const cottageSpots = compact ? [0.15, 0.3] : [0.12, 0.25, 0.35];
  const cottageXs: number[] = [];

  for (let c = 0; c < cottageSpots.length; c += 1) {
    const cx = Math.round(width * (cottageSpots[c]! + (random() - 0.5) * 0.025));
    if (cx < 8 || cx > waterStartX - 10) continue;
    cottageXs.push(cx);
    const cw = c === 1 ? 9 : 7;
    const ch = c === 1 ? 4 : 3;
    const half = Math.floor(cw / 2);
    const foot = midTop[cx]! + 2;
    const roofPeak = Math.floor(half / 2) + 2;

    // House body
    for (let dy = 0; dy < ch; dy += 1) {
      for (let dx = -half; dx <= half; dx += 1) {
        plant(cx + dx, foot - dy, 1.35);
      }
    }
    // Pitched roof with subtle moonlit rim on the right slope
    for (let r = 0; r < roofPeak; r += 1) {
      const span = Math.max(0, half + 1 - r * 2);
      for (let dx = -span; dx <= span; dx += 1) {
        const rim = dx === span ? 2.45 : 1.15;
        plant(cx + dx, foot - ch - r, rim);
      }
    }
    // Chimney on the left slope of the roof
    const chimX = cx - Math.max(1, half - 1);
    const chimTop = foot - ch - roofPeak;
    plant(chimX, chimTop, 1.2);
    plant(chimX, chimTop + 1, 1.2);
    if (c < 2) chimneys.push({ x: chimX, y: chimTop - 1, phase: random() * 10 });

    // Warm lit windows
    const winY = foot - 1;
    windows.push({
      x: cx - 1,
      y: winY,
      phase: random() * Math.PI * 2,
      rate: 0.7 + random() * 1.4,
      bright: true,
    });
    if (cw >= 9) {
      windows.push({
        x: cx + 2,
        y: winY,
        phase: random() * Math.PI * 2,
        rate: 0.5 + random() * 1.1,
        bright: random() < 0.7,
      });
      windows.push({
        x: cx,
        y: winY - 2,
        phase: random() * Math.PI * 2,
        rate: 0.9 + random() * 1.3,
        bright: random() < 0.65,
      });
    } else if (random() < 0.75) {
      windows.push({
        x: cx + 1,
        y: winY,
        phase: random() * Math.PI * 2,
        rate: 0.6 + random() * 1.2,
        bright: false,
      });
    }
  }

  /* Lush tiered conifer treeline along the middle ridge & far lakeshore. */
  for (let x = 2; x < width - 2; x += 2 + Math.floor(random() * 4)) {
    if (cottageXs.some((cx) => Math.abs(cx - x) < 7)) continue;
    const overLake = waterTop[x]! < waterBottom[x]!;
    if (random() < (overLake ? 0.36 : 0.22)) continue;
    const tall = (overLake ? 5 : 6) + Math.floor(random() * (overLake ? 5 : 8));
    // Anchor lakefront pines right on the far shore edge above the water plane.
    const foot = overLake ? waterLevel : midTop[x]! + 2;
    const moonSide = Math.sign(moonX - x);
    const moonBoost = Math.exp(-Math.abs(x - moonX) / (width * 0.25));
    const bodyLevel = 1.62 + 0.16 * (random() - 0.5);
    for (let row = 0; row < tall; row += 1) {
      const rawHalf = Math.floor(row * 0.44);
      // Slight evergreen bough notch only when wide enough to stay solidly connected.
      const half = row > 3 && row % 3 === 0 && rawHalf >= 2 ? rawHalf - 1 : rawHalf;
      for (let dx = -half; dx <= half; dx += 1) {
        const isRim = moonSide !== 0 && dx === half * moonSide && row > 0 && row < tall - 1;
        const level = isRim ? bodyLevel + 0.55 + 0.45 * moonBoost : bodyLevel;
        plant(x + dx, foot - tall + row, level);
      }
    }
    plant(x, foot, 1.35);
  }

  /* Foreground silhouettes: low bushes, rustic fence on left, and swaying grass blades. */
  const grass: GrassBlade[] = [];
  const fenceStart = Math.round(width * 0.04);
  const fenceEnd = Math.round(width * (compact ? 0.34 : 0.31));
  const fenceStep = compact ? 7 : 8;
  for (let x = fenceStart; x <= fenceEnd; x += fenceStep) {
    const foot = frontTop[x]! + 1;
    // Wooden fence post
    for (let dy = 0; dy <= 5; dy += 1) plant(x, foot - dy, 0.95);
    // Two sagging horizontal rails to the next post
    if (x + fenceStep <= fenceEnd) {
      const nextFoot = frontTop[x + fenceStep]! + 1;
      for (let dx = 1; dx < fenceStep; dx += 1) {
        const t = dx / fenceStep;
        const railBase = Math.round(foot + (nextFoot - foot) * t);
        plant(x + dx, railBase - 4, 1.05);
        plant(x + dx, railBase - 2, 1.05);
      }
    }
  }

  // Low foreground shrub silhouettes framing the far left and right edges
  const shrubXs = compact ? [4, width - 8] : [6, 15, width - 18, width - 7];
  for (const sx of shrubXs) {
    const radius = 3 + Math.floor(random() * 3);
    const baseY = frontTop[clamp(sx, 0, width - 1)]! + 1;
    for (let dy = -radius; dy <= 1; dy += 1) {
      for (let dx = -radius - 1; dx <= radius + 1; dx += 1) {
        if (dx * dx / ((radius + 1) ** 2) + dy * dy / (radius * radius) <= 0.95) {
          plant(sx + dx, baseY + dy, 1.15);
        }
      }
    }
  }

  // Animated wind-swaying grass tufts & lake-edge reeds along frontTop
  for (let x = 0; x < width; x += 1) {
    const nearWater = x >= waterStartX;
    const chance = nearWater ? 0.44 : 0.4;
    if (random() < chance) {
      const h = (nearWater ? 2 : 1) + Math.floor(random() * (nearWater ? 4 : 3));
      grass.push({
        x,
        y: frontTop[x]!,
        h,
        phase: random() * Math.PI * 2,
        level: 1.25 + (random() < 0.25 ? 0.35 : 0),
        reed: nearWater,
      });
    }
  }

  /* Clouds: lower moonlit cumulus wisps + slower upper high-altitude cirrus streaks. */
  const cloudTop = Math.max(0, moonY - 48);
  const cloudRows = Math.max(1, horizon - 4 - cloudTop);
  const cloudTex = new Float32Array(width * cloudRows);
  const cloudGain = new Float32Array(width * cloudRows);
  fillCloudLayer3(width, cloudTop, cloudRows, horizon, moonX, moonY, seed, skyMask, cloudTex, cloudGain);

  /* High-altitude wispy clouds drifting slowly above the moon band. */
  const highCloudTop = Math.max(0, moonY - 88);
  const highCloudRows = Math.max(1, Math.min(height, moonY - 12) - highCloudTop);
  const highCloudTex = new Float32Array(width * highCloudRows);
  const highCloudGain = new Float32Array(width * highCloudRows);
  const pHigh = Math.max(2, Math.round(width / 92));
  fillCloudLayer2(
    width,
    highCloudTop,
    highCloudRows,
    moonY - 12,
    14,
    moonX,
    moonY,
    1 / 58,
    0.7,
    1.45,
    0.35,
    0.65,
    width * 0.2,
    width * 0.72,
    makePeriodicXTable(width, pHigh),
    makePeriodicXTable(width, pHigh * 2),
    3.8,
    2.0,
    0.6,
    0.4,
    seed + 20,
    seed + 21,
    0.56,
    0.84,
    skyMask,
    highCloudTex,
    highCloudGain
  );

  /* Drifting valley mist nestled between the far ridge and mid ridge. */
  const mistTop = Math.max(0, horizon - 14);
  const mistRows = Math.max(1, Math.min(height - FADE_ROWS, height - 26) - mistTop);
  const mistTex = new Float32Array(width * mistRows);
  const mistGain = new Float32Array(width * mistRows);
  fillMistLayer(width, mistTop, mistRows, moonX, seed, farTop, midTop, frontTop, farMask, mistTex, mistGain);

  /* Stars in the dark upper sky. */
  const stars: Star[] = [];
  const starCount = Math.round((width * horizon) / 650);
  for (let n = 0; n < starCount; n += 1) {
    const x = Math.floor(random() * width);
    const y = Math.floor(random() * (moonY - 8));
    const i = y * width + x;
    if (!skyMask[i] || base[i]! > 2.6 || Math.hypot(x - moonX, y - moonY) < 28) continue;
    stars.push({
      i,
      level: 6 + Math.floor(random() * 4),
      phase: random() * Math.PI * 2,
      rate: 0.6 + random() * 2.2,
      hidden: false,
    });
  }

  /* Telegraph line receding from the near right toward the far left. */
  const overlay = new Map<number, number>();
  const ink = (x: number, y: number, level: number) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const i = y * width + x;
    const current = overlay.get(i);
    if (current === undefined || level < current) overlay.set(i, level);
  };

  const nearX = width * (compact ? 0.91 : 0.93);
  const farX = width * 0.04;
  const poleHeight = compact ? 46 : 52;
  interface Pole {
    x: number;
    top: number;
    foot: number;
    depth: number;
    arm: number;
  }
  const poles: Pole[] = [];
  let junctionLed: { x: number; y: number; flash: number } | null = null;

  for (let k = -1; ; k += 1) {
    const depth = 1 / (1 + 0.55 * k);
    if (depth < 0.16) break;
    const x = Math.round(farX + (nearX - farX) * depth);
    let foot = Math.round(height - (compact ? 42 : 44) + 27 * Math.pow(depth, 1.3));
    if (x >= 0 && x < width) foot = Math.max(foot, midTop[x]! + 2);
    const tall = Math.round(poleHeight * depth);
    poles.push({ x, top: foot - tall, foot, depth, arm: Math.max(2, Math.round(8 * depth)) });

    if (k < 0) continue;
    const level = depth > 0.5 ? 0 : 1;
    const thick = depth > 0.6 ? 2 : 1;
    for (let y = foot - tall; y <= foot; y += 1) {
      for (let dx = 0; dx < thick; dx += 1) ink(x + dx, y, level);
    }
    const upperY = foot - tall + Math.round(2 * depth);
    const lowerY = foot - tall + Math.round(7 * depth);
    const upperReach = Math.max(2, Math.round(8 * depth));
    const lowerReach = Math.max(1, Math.round(5 * depth));
    const arms = [
      { y: upperY, reach: upperReach },
      { y: lowerY, reach: lowerReach },
    ];
    for (const arm of arms) {
      for (let dx = -arm.reach; dx <= arm.reach + thick - 1; dx += 1) ink(x + dx, arm.y, level);
      // Glass insulator nubs along the top of the cross-arms
      if (depth > 0.35) {
        ink(x - arm.reach, arm.y - 1, level);
        ink(x + arm.reach + thick - 1, arm.y - 1, level);
      }
    }
    // Diagonal wooden cross-arm braces on the nearest poles
    if (depth > 0.65) {
      ink(x - 2, upperY + 1, level);
      ink(x - 1, upperY + 2, level);
      ink(x + thick + 1, upperY + 1, level);
      ink(x + thick, upperY + 2, level);
    }
    // Utility relay box on the nearest visible pole (k === 0)
    if (k === 0 && x < width - 4) {
      const boxY = foot - Math.round(tall * 0.42);
      for (let dy = 0; dy < 4; dy += 1) {
        for (let dx = -1; dx <= 2; dx += 1) ink(x + dx, boxY + dy, 0);
      }
      junctionLed = { x: x - 1, y: boxY + 1, flash: 0 };
    }
  }

  /* Three receding telegraph wires: upper-left, lower-right, and upper-right. */
  const wires: Int16Array[] = [];
  const wireDepth: Float32Array[] = [];
  const insulators: Insulator[] = [];
  const attachments = (pole: Pole) => {
    const thick = pole.depth > 0.6 ? 2 : 1;
    const lower = pole.top + Math.round(7 * pole.depth);
    const upper = pole.top + Math.round(2 * pole.depth);
    const reachLow = Math.max(1, Math.round(5 * pole.depth));
    return [
      [pole.x - pole.arm, upper],
      [pole.x + reachLow + thick - 1, lower],
      [pole.x + pole.arm + thick - 1, upper],
    ] as const;
  };
  for (let w = 0; w < 3; w += 1) {
    const points: number[] = [];
    const depths: number[] = [];
    for (let k = 0; k < poles.length - 1; k += 1) {
      const [x1, y1] = attachments(poles[k]!)[w]!;
      const [x2, y2] = attachments(poles[k + 1]!)[w]!;
      const d1 = poles[k]!.depth;
      const d2 = poles[k + 1]!.depth;
      // Only the nearer poles flash; the bunched-up far ones would flicker constantly.
      if (k > 0 && d1 >= FLASH_DEPTH && x1 >= 0 && x1 < width && y1 > 0 && y1 < height) {
        insulators.push({ x: x1, y: y1 - 1, wire: w, wirePos: points.length / 2, flash: 0 });
      }
      const span = Math.abs(x2 - x1);
      const sag = 1 + (w === 2 ? 0.085 : 0.07) * span;
      const steps = Math.ceil(span * 1.4 + Math.abs(y2 - y1) * 1.4) + 1;
      const level = poles[k + 1]!.depth > 0.4 ? (w === 2 ? 1 : 0) : 1;
      for (let s = 0; s <= steps; s += 1) {
        const t = s / steps;
        const x = Math.round(x1 + (x2 - x1) * t);
        const y = Math.round(y1 + (y2 - y1) * t + sag * 4 * t * (1 - t));
        const last = points.length;
        if (last && points[last - 2] === x && points[last - 1] === y) continue;
        points.push(x, y);
        depths.push(d1 + (d2 - d1) * t);
        ink(x, y, level);
      }
    }
    wires.push(Int16Array.from(points));
    wireDepth.push(Float32Array.from(depths));
  }

  /* Perches on the near spans of the two primary wires. */
  const slots: Slot[] = [];
  const minX = poles[3] ? poles[3].x + 4 : width * 0.28;
  const poleXs = poles.map((pole) => pole.x);
  for (const w of [0, 1]) {
    const points = wires[w]!;
    for (let p = 0; p < points.length; p += 2) {
      const x = points[p]!;
      const y = points[p + 1]!;
      if (x < minX || x > width - 8 || y < 14) continue;
      if (poleXs.some((poleX) => Math.abs(poleX - x) < 7)) continue;
      if (slots.some((slot) => Math.abs(slot.x - x) < 12 && Math.abs(slot.y - y) < 12)) continue;
      if (random() < 0.45) continue;
      slots.push({ x, y, wire: w, taken: false });
    }
  }

  const scene: Scene = {
    width,
    height,
    idx: new Uint8Array(size),
    staticIdx: new Uint8Array(size),
    staticBaked: false,
    calm: new Float32Array(size),
    base,
    cloudTex,
    cloudGain,
    highCloudTex,
    highCloudGain,
    mistTex,
    mistGain,
    cloudTop,
    cloudRows,
    highCloudTop,
    highCloudRows,
    mistTop,
    mistRows,
    overlayAt: Int32Array.from(overlay.keys()),
    overlayLevel: Uint8Array.from(overlay.values(), shade),
    stars,
    wires,
    wireDepth,
    insulators,
    junctionLed,
    slots,
    birds: [],
    distantBirds: [],
    pulses: [],
    grass,
    windows,
    chimneys,
    water: { startX: waterStartX, endX: waterEndX, top: waterTop, bottom: waterBottom },
    moonX,
    moonY,
    birdTarget: clamp(Math.round(width / 52), 2, Math.min(7, slots.length)),
    flyBand: [Math.max(8, cloudTop + 6), Math.max(12, horizon - 28)],
    horizon,
    time: 0,
    cloudShift: random() * width,
    highCloudShift: random() * width,
    mistShift: random() * width,
    nextPulse: 0,
    nextPass: 5 + random() * 6,
    nextArrival: 2,
    nextDistantFlock: 8 + random() * 10,
    random,
  };

  for (let n = 0; n < scene.birdTarget - 1; n += 1) {
    const slot = freeSlot(scene);
    if (!slot) break;
    slot.taken = true;
    scene.birds.push(perchedBird(scene, slot));
  }
  for (let n = 0; n < 4; n += 1) spawnPulse(scene, true);

  return scene;
}

function bakeStaticIdx(scene: Scene) {
  const { width, height, base, calm, staticIdx } = scene;
  for (let y = 0; y < height; y += 1) {
    const row = y * width;
    const bayerRow = (y & 3) * 4;
    for (let x = 0; x < width; x += 1) {
      let value = base[row + x]!;
      const quiet = calm[row + x]!;
      if (quiet > 0 && value > CALM_LEVEL) value -= (value - CALM_LEVEL) * quiet * CALM_DIM;
      const index = Math.floor(value * SHADES + BAYER[bayerRow + (x & 3)]!);
      staticIdx[row + x] = index < 0 ? 0 : index > TOP_SHADE ? TOP_SHADE : index;
    }
  }
  scene.staticBaked = true;
}

function freeSlot(scene: Scene, near?: Slot) {
  const free = scene.slots.filter((slot) => !slot.taken);
  if (!free.length) return null;
  if (near) {
    const nearby = free.filter((slot) => Math.hypot(slot.x - near.x, slot.y - near.y) < 42);
    if (nearby.length) return nearby[Math.floor(scene.random() * nearby.length)]!;
  }
  return free[Math.floor(scene.random() * free.length)]!;
}

function perchedBird(scene: Scene, slot: Slot): Bird {
  return {
    state: 'perched',
    pose: 'idle',
    poseTimer: 3 + scene.random() * 8,
    x: slot.x,
    y: slot.y,
    vx: 0,
    vy: 0,
    facing: scene.random() < 0.5 ? 1 : -1,
    phase: scene.random() * 10,
    slot,
    turn: 3 + scene.random() * 9,
    restless: 25 + scene.random() * 30,
    baseY: slot.y,
    hopFromX: slot.x,
    hopFromY: slot.y,
    hopProgress: 0,
  };
}

function spawnPulse(scene: Scene, anywhere = false) {
  const wire = Math.floor(scene.random() * scene.wires.length);
  const length = scene.wires[wire]!.length / 2;
  const forward = scene.random() < 0.5;
  const speed = (45 + scene.random() * 50) * (forward ? 1 : -1);
  const pos = anywhere ? scene.random() * length : forward ? 0 : length - 1;
  scene.pulses.push({ wire, pos, speed, bright: scene.random() < 0.55 });
}

function wireDepthAt(scene: Scene, wire: number, pos: number) {
  const depths = scene.wireDepth[wire]!;
  return depths[clamp(Math.floor(pos), 0, depths.length - 1)]!;
}

/**
 * Seconds until the next bird flies in, given how many perched birds are missing.
 * One gap waits 8–20 s, and the wait shrinks as more perches empty, down to about a second.
 */
function arrivalDelay(scene: Scene, missing: number) {
  return Math.max(1.2, (8 + scene.random() * 12) / Math.pow(Math.max(1, missing), 1.3));
}

function spawnArrival(scene: Scene) {
  const slot = freeSlot(scene);
  if (!slot) return;
  slot.taken = true;
  // Perches sit on the right half, so birds swoop in from that side, clear of the text.
  const x = scene.width + 12;
  const y = Math.max(6, slot.y - 20 - scene.random() * 26);
  scene.birds.push({
    state: 'arriving',
    pose: 'idle',
    poseTimer: 0,
    x,
    y,
    vx: 0,
    vy: 0,
    facing: -1,
    phase: scene.random() * 10,
    slot,
    turn: 0,
    restless: 28 + scene.random() * 30,
    baseY: y,
    hopFromX: x,
    hopFromY: y,
    hopProgress: 0,
  });
}

function spawnPass(scene: Scene) {
  const fromLeft = scene.random() < 0.5;
  const [low, high] = scene.flyBand;
  const y = low + scene.random() * Math.max(1, high - low);
  const count = 1 + Math.floor(scene.random() * 3);
  for (let n = 0; n < count; n += 1) {
    const x = (fromLeft ? -14 : scene.width + 14) + (fromLeft ? -1 : 1) * n * (14 + scene.random() * 10);
    const birdY = y + (scene.random() - 0.5) * 4;
    scene.birds.push({
      state: 'passing',
      pose: 'idle',
      poseTimer: 0,
      x,
      y: birdY,
      vx: (fromLeft ? 1 : -1) * (32 + scene.random() * 10),
      vy: 0,
      facing: fromLeft ? 1 : -1,
      phase: scene.random() * 10,
      slot: null,
      turn: 0,
      restless: 0,
      baseY: birdY,
      hopFromX: x,
      hopFromY: birdY,
      hopProgress: 0,
    });
  }
}

function spawnDistantFlock(scene: Scene) {
  const fromLeft = scene.random() < 0.45;
  const bandTop = Math.max(12, scene.moonY - 24);
  const bandBottom = Math.max(bandTop + 4, scene.horizon - 16);
  const baseY = bandTop + scene.random() * (bandBottom - bandTop);
  const count = 3 + Math.floor(scene.random() * 3);
  const speed = (fromLeft ? 1 : -1) * (12 + scene.random() * 6);
  const startX = fromLeft ? Math.round(scene.width * 0.42) : scene.width + 8;
  for (let n = 0; n < count; n += 1) {
    const offsetX = (fromLeft ? -1 : 1) * (n * 5 + scene.random() * 3);
    const offsetY = (n % 2 === 0 ? -1 : 1) * Math.ceil(n / 2) * 2.5 + (scene.random() - 0.5) * 1.5;
    scene.distantBirds.push({
      x: startX + offsetX,
      y: baseY + offsetY,
      vx: speed,
      baseY: baseY + offsetY,
      phase: scene.random() * Math.PI * 2,
    });
  }
}

/** Quiet the scene behind `rects` (the hero text); see CALM_LEVEL. */
export function setTextAreas(scene: Scene, rects: Rect[]) {
  const { width, height, calm } = scene;
  calm.fill(0);
  const invFalloff = 1 / CALM_FALLOFF;
  for (const rect of rects) {
    const right = rect.x + rect.w - 1;
    const bottom = rect.y + rect.h - 1;
    const y0 = Math.max(0, rect.y - CALM_FALLOFF);
    const y1 = Math.min(height - 1, bottom + CALM_FALLOFF);
    const x0 = Math.max(0, rect.x - CALM_FALLOFF);
    const x1 = Math.min(width - 1, right + CALM_FALLOFF);
    for (let y = y0; y <= y1; y += 1) {
      const dy = y < rect.y ? rect.y - y : y > bottom ? y - bottom : 0;
      const dySq = dy * dy;
      const row = y * width;
      for (let x = x0; x <= x1; x += 1) {
        const dx = x < rect.x ? rect.x - x : x > right ? x - right : 0;
        let weight: number;
        if (dx === 0 && dy === 0) {
          weight = 1;
        } else {
          const dist = dx === 0 ? dy : dy === 0 ? dx : Math.sqrt(dx * dx + dySq);
          if (dist >= CALM_FALLOFF) continue;
          const t = dist * invFalloff;
          weight = 1 - t * t * (3 - 2 * t);
        }
        const i = row + x;
        if (weight > calm[i]!) calm[i] = weight;
      }
    }
  }
  for (const star of scene.stars) star.hidden = calm[star.i]! > 0.02;

  // Passing birds cross the full width, so keep them under the lowest text.
  const textBottom = rects.reduce((lowest, rect) => Math.max(lowest, rect.y + rect.h), 0);
  const high = scene.horizon - 6;
  scene.flyBand = [Math.min(high - 2, Math.max(scene.flyBand[0], textBottom + 6)), high];
  bakeStaticIdx(scene);
}

/** Advance the simulation by `dt` seconds. */
export function stepScene(scene: Scene, dt: number) {
  const { random, width } = scene;
  scene.time += dt;
  scene.cloudShift = (scene.cloudShift + dt * 2.2) % width;
  scene.highCloudShift = (scene.highCloudShift + dt * 0.9) % width;
  scene.mistShift = (scene.mistShift + dt * 1.45) % width;

  /* Wire pulses & pole insulator flashes. */
  scene.nextPulse -= dt;
  if (scene.nextPulse <= 0) {
    spawnPulse(scene);
    scene.nextPulse = 0.25 + random() * 0.7;
  }

  for (const ins of scene.insulators) {
    if (ins.flash > 0) ins.flash = Math.max(0, ins.flash - dt);
  }
  if (scene.junctionLed && scene.junctionLed.flash > 0) {
    scene.junctionLed.flash = Math.max(0, scene.junctionLed.flash - dt);
  }

  scene.pulses = scene.pulses.filter((pulse) => {
    const prev = pulse.pos;
    // Packets ease off as the line recedes, so the far poles don't strobe past.
    const depth = wireDepthAt(scene, pulse.wire, pulse.pos);
    pulse.pos += pulse.speed * Math.max(0.45, Math.sqrt(Math.min(1, depth))) * dt;
    const low = Math.min(prev, pulse.pos);
    const high = Math.max(prev, pulse.pos);
    for (const ins of scene.insulators) {
      if (ins.wire === pulse.wire && ins.wirePos >= low && ins.wirePos <= high) {
        ins.flash = 0.22;
        if (scene.junctionLed && ins.wirePos < 25) scene.junctionLed.flash = 0.28;
      }
    }
    return pulse.pos >= 0 && pulse.pos < scene.wires[pulse.wire]!.length / 2;
  });

  /* Distant silhouette flocks. */
  scene.nextDistantFlock -= dt;
  if (scene.nextDistantFlock <= 0) {
    spawnDistantFlock(scene);
    scene.nextDistantFlock = 30 + random() * 25;
  }
  scene.distantBirds = scene.distantBirds.filter((bird) => {
    bird.x += bird.vx * dt;
    bird.y = bird.baseY + Math.sin(scene.time * 2.2 + bird.phase) * 1.4;
    return bird.vx > 0 ? bird.x < width + 16 : bird.x > Math.round(width * 0.35);
  });

  /* Passing birds & perched comings/goings. */
  scene.nextPass -= dt;
  if (scene.nextPass <= 0) {
    spawnPass(scene);
    scene.nextPass = 12 + random() * 14;
  }

  let settled = scene.birds.filter(
    (bird) => bird.state === 'perched' || bird.state === 'arriving' || bird.state === 'hopping'
  ).length;
  // The timer only runs while a perch is empty, so a departure is never replaced instantly.
  if (settled < scene.birdTarget) {
    scene.nextArrival -= dt;
    if (scene.nextArrival <= 0) {
      spawnArrival(scene);
      settled += 1;
      scene.nextArrival = arrivalDelay(scene, scene.birdTarget - settled);
    }
  }

  scene.birds = scene.birds.filter((bird) => {
    switch (bird.state) {
      case 'perched':
        bird.turn -= dt;
        if (bird.turn <= 0) {
          bird.facing = bird.facing === 1 ? -1 : 1;
          bird.turn = 4 + random() * 10;
        }
        bird.poseTimer -= dt;
        if (bird.poseTimer <= 0) {
          if (bird.pose !== 'idle') {
            bird.pose = 'idle';
            bird.poseTimer = 5 + random() * 9;
          } else {
            const roll = random();
            if (roll < 0.45) {
              bird.pose = 'tail';
              bird.poseTimer = 0.28 + random() * 0.22;
            } else if (roll < 0.76) {
              bird.pose = 'chirp';
              bird.poseTimer = 0.4 + random() * 0.35;
            } else {
              bird.pose = 'preen';
              bird.poseTimer = 0.7 + random() * 0.65;
            }
          }
        }
        bird.restless -= dt;
        if (bird.restless <= 0) {
          const nextSlot = bird.slot ? freeSlot(scene, bird.slot) : null;
          if (nextSlot && random() < 0.4) {
            // Short flutter-hop to a nearby wire perch.
            if (bird.slot) bird.slot.taken = false;
            nextSlot.taken = true;
            bird.hopFromX = bird.x;
            bird.hopFromY = bird.y;
            bird.slot = nextSlot;
            bird.hopProgress = 0;
            bird.facing = nextSlot.x >= bird.x ? 1 : -1;
            bird.state = 'hopping';
            bird.pose = 'idle';
          } else if (settled >= Math.max(2, scene.birdTarget - 1) && random() < 0.45) {
            // Natural takeoff so another bird can swoop in later.
            if (bird.slot) bird.slot.taken = false;
            bird.slot = null;
            bird.state = 'leaving';
            const dir = bird.x > width * 0.72 ? 1 : -1;
            bird.vx = dir * (22 + random() * 16);
            bird.vy = -(14 + random() * 14);
            bird.facing = dir > 0 ? 1 : -1;
            settled -= 1;
            const delay = arrivalDelay(scene, scene.birdTarget - settled);
            // The first gap starts a fresh wait; further gaps can only shorten it.
            scene.nextArrival = settled === scene.birdTarget - 1 ? delay : Math.min(scene.nextArrival, delay);
          } else {
            bird.restless = 22 + random() * 26;
          }
        }
        return true;

      case 'hopping': {
        const slot = bird.slot!;
        bird.hopProgress += dt * 1.5;
        if (bird.hopProgress >= 1) {
          bird.state = 'perched';
          bird.x = slot.x;
          bird.y = slot.y;
          bird.pose = 'tail'; // Balance tail-flick on landing!
          bird.poseTimer = 0.32;
          bird.restless = 25 + random() * 30;
          return true;
        }
        const t = smooth(bird.hopProgress);
        const arc = Math.sin(bird.hopProgress * Math.PI) * 9;
        bird.x = bird.hopFromX + (slot.x - bird.hopFromX) * t;
        bird.y = bird.hopFromY + (slot.y - bird.hopFromY) * t - arc;
        return true;
      }

      case 'arriving': {
        const slot = bird.slot!;
        const dx = slot.x - bird.x;
        const dy = slot.y - bird.y;
        const distance = Math.hypot(dx, dy);
        const speed = Math.min(52, 13 + distance * 1.45);
        if (distance <= speed * dt + 0.5) {
          bird.state = 'perched';
          bird.x = slot.x;
          bird.y = slot.y;
          bird.pose = 'tail';
          bird.poseTimer = 0.35;
          bird.turn = 3 + random() * 9;
          bird.restless = 28 + random() * 30;
          return true;
        }
        bird.x += (dx / distance) * speed * dt;
        bird.y += (dy / distance) * speed * dt;
        bird.facing = dx >= 0 ? 1 : -1;
        return true;
      }

      case 'leaving':
        bird.vy -= 34 * dt;
        bird.vx *= 1 + dt * 0.6;
        bird.x += bird.vx * dt;
        bird.y += bird.vy * dt;
        return bird.x > -20 && bird.x < width + 20 && bird.y > -20;

      case 'passing':
        bird.x += bird.vx * dt;
        bird.y = bird.baseY + Math.sin(scene.time * 2.6 + bird.phase) * 1.6;
        return bird.vx > 0 ? bird.x < width + 40 : bird.x > -40;
    }
  });
}

/** Scatter the birds near (x, y); with none nearby, fire a burst of packets. */
export function pokeScene(scene: Scene, x: number, y: number) {
  let scattered = 0;
  for (const bird of scene.birds) {
    if (bird.state !== 'perched' && bird.state !== 'arriving' && bird.state !== 'hopping') continue;
    if (Math.hypot(bird.x - x, bird.y - y) > 38) continue;
    if (bird.slot) bird.slot.taken = false;
    bird.slot = null;
    bird.state = 'leaving';
    const away = bird.x === x ? (scene.random() < 0.5 ? -1 : 1) : Math.sign(bird.x - x);
    bird.vx = away * (26 + scene.random() * 22);
    bird.vy = -(18 + scene.random() * 22);
    bird.facing = away > 0 ? 1 : -1;
    scattered += 1;
  }

  if (scattered) {
    scene.nextArrival = 2.8 + scene.random() * 2;
  } else {
    for (let n = 0; n < 8; n += 1) spawnPulse(scene);
  }
}

function drawSprite(scene: Scene, art: Sprite, x: number, y: number, facing: 1 | -1) {
  const { width, height, idx } = scene;
  const left = Math.round(x) - (facing === 1 ? art.ax : art.w - 1 - art.ax);
  const top = Math.round(y) - art.ay;
  for (let row = 0; row < art.h; row += 1) {
    const py = top + row;
    if (py < 0 || py >= height) continue;
    for (let col = 0; col < art.w; col += 1) {
      const level = art.px[row * art.w + (facing === 1 ? col : art.w - 1 - col)]!;
      const px = left + col;
      if (level < 0 || px < 0 || px >= width) continue;
      idx[py * width + px] = level;
    }
  }
}

/** Rasterise the current state into `scene.idx`. */
export function renderScene(scene: Scene) {
  const {
    width,
    height,
    base,
    calm,
    idx,
    staticIdx,
    cloudTex,
    cloudGain,
    cloudTop,
    cloudRows,
    highCloudTex,
    highCloudGain,
    highCloudTop,
    highCloudRows,
    mistTex,
    mistGain,
    mistTop,
    mistRows,
    time,
  } = scene;

  const shift = Math.floor(scene.cloudShift);
  const highShift = Math.floor(scene.highCloudShift);
  const mistShift = Math.floor(scene.mistShift);
  const cloudEnd = cloudTop + cloudRows;
  const highCloudEnd = highCloudTop + highCloudRows;
  const mistEnd = mistTop + mistRows;

  /* 1. Copy pre-dithered static sky/hills, then composite drifting clouds and valley mist only where present. */
  if (!scene.staticBaked) bakeStaticIdx(scene);
  idx.set(staticIdx);

  const dynStart = Math.max(0, Math.min(cloudTop, highCloudTop, mistTop));
  const dynEnd = Math.min(height, Math.max(cloudEnd, highCloudEnd, mistEnd));

  for (let y = dynStart; y < dynEnd; y += 1) {
    const inClouds = y >= cloudTop && y < cloudEnd;
    const inHighClouds = y >= highCloudTop && y < highCloudEnd;
    const inMist = y >= mistTop && y < mistEnd;
    if (!inClouds && !inHighClouds && !inMist) continue;

    const row = y * width;
    const bayerRow = (y & 3) * 4;
    const texRow = (y - cloudTop) * width;
    const highRow = (y - highCloudTop) * width;
    const mRow = (y - mistTop) * width;

    for (let x = 0; x < width; x += 1) {
      let delta = 0;
      let quiet = -1;
      if (inClouds) {
        const rawGain = cloudGain[texRow + x]!;
        if (rawGain > 0) {
          let sx = x + shift;
          if (sx >= width) sx -= width;
          const tex = cloudTex[texRow + sx]!;
          if (tex > 0) {
            quiet = calm[row + x]!;
            const gain = rawGain * (1 - quiet * CALM_CLOUDS);
            if (gain > 0) delta += gain * tex;
          }
        }
      }
      if (inHighClouds) {
        const rawGain = highCloudGain[highRow + x]!;
        if (rawGain > 0) {
          let sx = x + highShift;
          if (sx >= width) sx -= width;
          const tex = highCloudTex[highRow + sx]!;
          if (tex > 0) {
            if (quiet < 0) quiet = calm[row + x]!;
            const gain = rawGain * (1 - quiet * CALM_CLOUDS);
            if (gain > 0) delta += gain * tex;
          }
        }
      }
      if (inMist) {
        const gain = mistGain[mRow + x]!;
        if (gain > 0) {
          let sx = x + mistShift;
          if (sx >= width) sx -= width;
          const tex = mistTex[mRow + sx]!;
          if (tex > 0) delta += gain * tex;
        }
      }
      if (delta === 0) continue;
      let value = base[row + x]! + delta;
      if (quiet < 0) quiet = calm[row + x]!;
      if (quiet > 0 && value > CALM_LEVEL) value -= (value - CALM_LEVEL) * quiet * CALM_DIM;
      const index = Math.floor(value * SHADES + BAYER[bayerRow + (x & 3)]!);
      idx[row + x] = index < 0 ? 0 : index > TOP_SHADE ? TOP_SHADE : index;
    }
  }

  /* 2. Animated horizontal shimmering moonlight reflections on the valley lake. */
  const { water, moonX } = scene;
  const lakeMaxSpan = Math.max(10, Math.round(width * 0.075));
  const shimmerMinX = Math.max(0, moonX - lakeMaxSpan);
  const shimmerMaxX = Math.min(water.endX, moonX + lakeMaxSpan);
  // Scan row-by-row so every glint is a crisp, flat horizontal water ripple.
  let minWaterY = height;
  let maxWaterY = 0;
  for (let x = shimmerMinX; x <= shimmerMaxX; x += 1) {
    if (water.top[x]! < water.bottom[x]!) {
      if (water.top[x]! < minWaterY) minWaterY = water.top[x]!;
      if (water.bottom[x]! > maxWaterY) maxWaterY = water.bottom[x]!;
    }
  }
  // Ripples run at about a third of real time so the moonlit water stays calm.
  const rippleTime = time * LAKE_RIPPLE_SPEED;
  for (let y = minWaterY; y < maxWaterY; y += 1) {
    const depth = (y - minWaterY) / Math.max(1, maxWaterY - minWaterY);
    const rowPulse = 0.5 + 0.5 * Math.sin(rippleTime * 2.2 + y * 2.1);
    const rowShift = Math.sin(rippleTime * 1.35 + y * 1.65) * 1.8;
    const halfWidth = (2.5 + (1 - depth * 0.5) * (lakeMaxSpan * 0.55)) * (0.55 + 0.45 * rowPulse);
    if (rowPulse < 0.22) continue;
    for (let x = shimmerMinX; x <= shimmerMaxX; x += 1) {
      if (y < water.top[x]! || y >= water.bottom[x]!) continue;
      const adx = Math.abs(x - (moonX + rowShift));
      if (adx > halfWidth) continue;
      // Gentle horizontal sparkle gaps along the ripple bar
      const gap = Math.sin(x * 0.55 + y * 3.1 + rippleTime * 1.6);
      if (adx > 2.5 && gap < -0.15) continue;
      const core = 1 - adx / Math.max(1, halfWidth);
      const level = core > 0.65 && rowPulse > 0.62 ? TOP : 5.2 + core * 4.8 * rowPulse;
      idx[y * width + x] = shade(level);
    }
  }

  /* 3. Twinkling stars in the dark upper sky. */
  for (const star of scene.stars) {
    const twinkle = 0.5 + 0.5 * Math.sin(time * star.rate + star.phase);
    if (star.hidden || twinkle < 0.3) continue;
    if (idx[star.i]! > STAR_CEIL) continue;
    idx[star.i] = shade(star.level + (twinkle > 0.85 ? 2 : 0));
  }

  /* 4. Distant silhouette flock flying across the far moonlit sky. */
  for (const bird of scene.distantBirds) {
    const bx = Math.round(bird.x);
    const by = Math.round(bird.y);
    if (bx < 1 || bx >= width - 1 || by < 1 || by >= height - 1) continue;
    if (calm[by * width + bx]! > 0.35) continue;
    const flap = Math.sin(time * 9 + bird.phase) > 0 ? -1 : 0;
    idx[by * width + bx] = SILHOUETTE;
    idx[(by + flap) * width + (bx - 1)] = SILHOUETTE;
    idx[(by + flap) * width + (bx + 1)] = SILHOUETTE;
  }

  /* 6. Warm cottage windows & gently curling chimney smoke. */
  for (const win of scene.windows) {
    const flicker = 0.5 + 0.5 * Math.sin(time * win.rate + win.phase);
    idx[win.y * width + win.x] = win.bright || flicker > 0.35 ? ACCENT_WINDOW_BRIGHT : ACCENT_WINDOW_DIM;
  }

  for (const chim of scene.chimneys) {
    for (let p = 0; p < 5; p += 1) {
      const age = (time * 0.55 + chim.phase + p * 0.2) % 1;
      const sy = Math.round(chim.y - age * 10);
      const sx = Math.round(chim.x + age * 4.5 + Math.sin(age * 7 + chim.phase) * 0.9);
      if (sx < 0 || sx >= width || sy < 0 || sy >= height) continue;
      const si = sy * width + sx;
      if (calm[si]! > 0.3) continue;
      const puffLevel = 4.2 - age * 2.1;
      const col = shade(puffLevel);
      if (col > idx[si]!) idx[si] = col;
    }
  }

  /* 8. Foreground grass blades & reeds. The meadow grass is still; only the taller lake reeds
     nod, slowly and at the tip, so the bottom edge doesn't pull the eye. */
  for (const blade of scene.grass) {
    let lean = 0;
    if (blade.reed && blade.h >= 3) {
      const gust = Math.sin(time * 0.8 - blade.x * 0.05 + blade.phase * 0.5);
      lean = gust > 0.7 ? 1 : 0;
    }
    const col = shade(blade.level);
    for (let dy = 1; dy <= blade.h; dy += 1) {
      const bx = blade.x + (dy === blade.h ? lean : 0);
      const by = blade.y - dy;
      if (bx < 0 || bx >= width || by < 0 || by >= height) continue;
      idx[by * width + bx] = col;
    }
  }

  /* 9. Telegraph poles and wires. */
  const { overlayAt, overlayLevel } = scene;
  for (let n = 0; n < overlayAt.length; n += 1) idx[overlayAt[n]!] = overlayLevel[n]!;

  /* 10. Pole insulator flares & foreground junction LED. */
  for (const ins of scene.insulators) {
    if (ins.flash <= 0) continue;
    const ii = ins.y * width + ins.x;
    idx[ii] = shade(ins.flash > 0.11 ? TOP : 9);
  }
  if (scene.junctionLed) {
    const ledOn = scene.junctionLed.flash > 0 || Math.sin(time * 3.4) > 0.65;
    if (ledOn) {
      idx[scene.junctionLed.y * width + scene.junctionLed.x] =
        scene.junctionLed.flash > 0.08 ? shade(TOP) : shade(8);
    }
  }

  /* 11. Wire packets with soft luminous halo, dimming and shortening into the distance. */
  for (const pulse of scene.pulses) {
    const points = scene.wires[pulse.wire]!;
    const head = Math.floor(pulse.pos);
    const back = pulse.speed > 0 ? -1 : 1;
    const near = clamp((wireDepthAt(scene, pulse.wire, head) - 0.16) / 0.32, 0, 1);
    const bright = pulse.bright && near > 0.6;
    const len = Math.max(2, Math.round((bright ? 4 : 3) * (0.5 + 0.5 * near)));
    const dim = Math.round((1 - near) * 2);
    for (let n = len - 1; n >= 0; n -= 1) {
      const p = head + back * n;
      if (p < 0 || p * 2 >= points.length) continue;
      const x = points[p * 2]!;
      const y = points[p * 2 + 1]!;
      if (x < 0 || x >= width || y < 0 || y >= height) continue;
      idx[y * width + x] = TRAIL[Math.min(TRAIL.length - 1, n + dim)]!;
      // Subtle 1px halo above/below the bright packet head.
      if (n === 0 && bright) {
        if (y > 0 && idx[(y - 1) * width + x]! < HALO_COL) idx[(y - 1) * width + x] = HALO_COL;
        if (y < height - 1 && idx[(y + 1) * width + x]! < HALO_COL) idx[(y + 1) * width + x] = HALO_COL;
      }
    }
  }

  /* 12. Birds on the wires and in flight. */
  for (const bird of scene.birds) {
    if (bird.state === 'perched') {
      const art =
        bird.pose === 'tail'
          ? PERCHED_TAIL_UP
          : bird.pose === 'chirp'
            ? PERCHED_CHIRP
            : bird.pose === 'preen'
              ? PERCHED_PREEN
              : PERCHED;
      drawSprite(scene, art, bird.x, bird.y - 1, bird.facing);
    } else {
      const rate = bird.state === 'leaving' ? 12 : bird.state === 'hopping' ? 14 : 8;
      const frame = Math.floor((time + bird.phase) * rate) % FLYING.length;
      drawSprite(scene, FLYING[frame]!, bird.x, bird.y, bird.facing);
    }
  }
}
