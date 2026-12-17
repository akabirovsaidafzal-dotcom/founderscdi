/** What this visitor's device should be asked to do. Read on the client only (after mount). */
export type Caps = { reduce: boolean; coarse: boolean; lowEnd: boolean; desktop: boolean };

export function readCaps(): Caps {
  const mq = (q: string) => window.matchMedia(q).matches;
  const reduce = mq("(prefers-reduced-motion: reduce)");
  const coarse = mq("(pointer: coarse)");
  const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
  const saveData = !!nav.connection?.saveData;
  const lowMem = typeof nav.deviceMemory === "number" && nav.deviceMemory <= 4;
  return { reduce, coarse, lowEnd: reduce || coarse || saveData || lowMem, desktop: mq("(min-width: 1024px)") && !coarse };
}

/** Run once the browser is idle (or after `timeout` ms), so heavy extras never compete with the first paint. */
export function whenIdle(cb: () => void, timeout = 2500) {
  const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
  if (w.requestIdleCallback) {
    const id = w.requestIdleCallback(cb, { timeout });
    return () => w.cancelIdleCallback?.(id);
  }
  const id = window.setTimeout(cb, 1200);
  return () => window.clearTimeout(id);
}

/** Same format as lib/points' fmtPoints (that module also holds database code, so it can't ship to the browser). */
export const fmtPoints = (n: number) => n.toLocaleString("en-US");
