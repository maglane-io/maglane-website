import type { ExampleRoute } from '../exampleRoutes';

export const SCRAPE_VISIBLE_ROWS = 11;
export const SCRAPE_INITIAL_TOTAL = 12480;

const PORTS = [80, 1080, 3128, 4145, 8000, 8080, 8443, 8888, 9050];
const PREFIXES = ['192.0.2', '198.51.100', '203.0.113'];
const PROTOCOLS = ['http', 'https', 'socks4', 'socks5'];
const SOURCES = ['list', 'source', 'import', 'provider'];

/** Deterministic initial rows so SSR and initial render are reproducible. */
export function seededScrapeRows(count = SCRAPE_VISIBLE_ROWS): ExampleRoute[] {
  let seed = 42;
  const next = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const pick = <T,>(items: readonly T[]): T => items[Math.floor(next() * items.length)]!;

  return Array.from({ length: count }, () => {
    const roll = next();
    let address: string;
    if (roll < 0.1) {
      address = `[2001:db8::${Math.floor(next() * 0xffff).toString(16)}]:${pick(PORTS)}`;
    } else if (roll < 0.18) {
      address = `gw${1 + Math.floor(next() * 9)}.provider.example:${pick(PORTS)}`;
    } else {
      address = `${pick(PREFIXES)}.${1 + Math.floor(next() * 254)}:${pick(PORTS)}`;
    }
    return { address, protocol: pick(PROTOCOLS), source: pick(SOURCES) };
  });
}

export const CHECK_COLUMNS = 24;
export const CHECK_ROWS = 9;
export const CHECK_COUNT = CHECK_COLUMNS * CHECK_ROWS;
export const CHECK_ALIVE_RATIO = 0.6;

export type CellState = 'idle' | 'probe' | 'alive' | 'dead';

export function seededCheckStates(): CellState[] {
  let seed = 7;
  return Array.from({ length: CHECK_COUNT }, () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    const roll = seed / 2147483648;
    if (roll < 0.12) return 'idle';
    return roll < 0.12 + 0.88 * CHECK_ALIVE_RATIO ? 'alive' : 'dead';
  });
}

export function settleCheckCell(): CellState {
  return Math.random() < CHECK_ALIVE_RATIO ? 'alive' : 'dead';
}

export const ROTATE_UPSTREAMS = [
  { label: '192.0.2.18:8080', reputation: 'good' },
  { label: '198.51.100.4:1080', reputation: 'good' },
  { label: '203.0.113.77:3128', reputation: 'neutral' },
  { label: 'gw2.provider.example', reputation: 'good' },
] as const;
