export type IdleDeadlineLike = { timeRemaining: () => number };

/**
 * Run `callback` when the main thread is idle. Falls back to a short timeout
 * with an ~8 ms budget where `requestIdleCallback` is unavailable (Safari).
 * Returns a function that cancels the pending callback.
 */
export function onIdle(callback: (deadline: IdleDeadlineLike) => void): () => void {
  if (typeof window.requestIdleCallback === 'function') {
    const handle = window.requestIdleCallback(callback, { timeout: 2000 });
    return () => window.cancelIdleCallback(handle);
  }

  const handle = window.setTimeout(() => {
    const end = performance.now() + 8;
    callback({ timeRemaining: () => Math.max(0, end - performance.now()) });
  }, 50);
  return () => window.clearTimeout(handle);
}

/** Run `callback` in idle time once the window `load` event has fired. */
export function afterLoadIdle(callback: (deadline: IdleDeadlineLike) => void): () => void {
  let cancelIdle: (() => void) | null = null;
  const schedule = () => {
    cancelIdle = onIdle(callback);
  };

  if (document.readyState === 'complete') {
    schedule();
  } else {
    window.addEventListener('load', schedule, { once: true });
  }

  return () => {
    window.removeEventListener('load', schedule);
    cancelIdle?.();
  };
}
