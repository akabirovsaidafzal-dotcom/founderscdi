/** What this visitor's device should be asked to do. Read on the client only (after mount). */
export type Caps = { reduce: boolean; coarse: boolean; lowEnd: boolean; desktop: boolean; can3d: boolean; why3d: string };

export function readCaps(): Caps {
  const mq = (q: string) => window.matchMedia(q).matches;
  const reduce = mq("(prefers-reduced-motion: reduce)");
  const coarse = mq("(pointer: coarse)");
  const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
  const saveData = !!nav.connection?.saveData;
  const lowMem = typeof nav.deviceMemory === "number" && nav.deviceMemory <= 4;
  const fewCores = (navigator.hardwareConcurrency || 4) <= 4;
  // the live 3D layer is off for visitors: starting it froze the page for 1.5 s on a normal laptop and up to 8 s on a weak
  // phone. The frames show sharp stills of the same objects. ?3d=on brings it back (for new stills); ?3d=gpu: native WebGPU.
  const force = new URLSearchParams(location.search).get("3d");
  const why3d = force === "off" ? "forced off" : force === "on" || force === "gl" || force === "gpu" ? "" : reduce ? "reduced motion" : saveData ? "data saver" : lowMem ? "low memory" : "stills by default";
  return { reduce, coarse, lowEnd: reduce || coarse || saveData || lowMem || fewCores, desktop: mq("(min-width: 1024px)") && !coarse, can3d: !why3d, why3d };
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

/** Run once `el` comes within a screen of the viewport (plugin imports and their DOM work wait until then). */
export function whenNear(el: Element, cb: () => void, margin = "100% 0px") {
  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    cb();
  }, { rootMargin: margin });
  io.observe(el);
  return () => io.disconnect();
}
