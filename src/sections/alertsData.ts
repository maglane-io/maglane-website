export const THRESHOLD = 50;
export const VALUES = [72, 70, 71, 68, 66, 63, 58, 54, 47, 41, 36, 33, 35, 40, 46, 52, 58, 63, 67, 70, 72, 71, 73, 74];
export const LAST = VALUES.length - 1;
export const START_MINUTE = 0; // 12:00
export const TICK_MS = 650;
export const HOLD_TICKS = 6;
export const DESTINATIONS = 'Production Discord, Ops mailbox, webhook';

export type Tone = 'bad' | 'ok';

export interface LogEvent {
  minute: number;
  tone: Tone;
  title: string;
  detail: string;
}

export function clock(minute: number) {
  return `12:${String(START_MINUTE + minute).padStart(2, '0')}`;
}

function buildEvents(): LogEvent[] {
  const events: LogEvent[] = [];
  let breachSince: number | null = null;
  let healthySince: number | null = null;
  let open = false;

  VALUES.forEach((value, minute) => {
    const breach = value < THRESHOLD;
    if (!open) {
      if (breach) {
        if (breachSince === null) {
          breachSince = minute;
          events.push({ minute, tone: 'bad', title: 'breach observed', detail: `${value} < ${THRESHOLD} · waiting 2 min` });
        } else if (minute - breachSince >= 2) {
          open = true;
          healthySince = null;
          events.push({ minute, tone: 'bad', title: 'incident opened', detail: `${value} < ${THRESHOLD} → ${DESTINATIONS}` });
        }
      } else {
        breachSince = null;
      }
    } else if (!breach) {
      if (healthySince === null) {
        healthySince = minute;
        events.push({ minute, tone: 'ok', title: 'healthy again', detail: `${value} ≥ ${THRESHOLD} · waiting 2 min` });
      } else if (minute - healthySince >= 2) {
        open = false;
        breachSince = null;
        events.push({ minute, tone: 'ok', title: 'recovered', detail: `${value} ≥ ${THRESHOLD} → recovery message sent` });
      }
    } else {
      healthySince = null;
    }
  });

  return events;
}

export const EVENTS = buildEvents();
export const OPENED = EVENTS.find((event) => event.title === 'incident opened')?.minute ?? LAST;
export const RECOVERED = EVENTS.find((event) => event.title === 'recovered')?.minute ?? LAST;

/* Chart geometry (SVG user units). */
export const W = 640;
export const H = 240;
export const PAD = { top: 20, right: 16, bottom: 30, left: 36 };
export const Y_MAX = 80;
export const x = (minute: number) => Math.round((PAD.left + (minute / LAST) * (W - PAD.left - PAD.right)) * 10) / 10;
export const y = (value: number) => Math.round((PAD.top + (1 - value / Y_MAX) * (H - PAD.top - PAD.bottom)) * 10) / 10;

export function alertState(minute: number) {
  return minute >= OPENED && minute < RECOVERED ? 'incident open' : minute >= RECOVERED ? 'recovered' : 'healthy';
}
