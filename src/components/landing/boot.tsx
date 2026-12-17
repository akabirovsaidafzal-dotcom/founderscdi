"use client";

import { useEffect } from "react";
import { whenIdle } from "./runtime/caps";

/**
 * Starts the landing page's motion runtime once the page has loaded and the main thread is idle.
 * Nothing here blocks the first paint or LCP: the runtime (GSAP, ScrollTrigger, Lenis) is a separate chunk.
 */
export function LandingBoot() {
  useEffect(() => {
    let stop: (() => void) | undefined;
    let cancelled = false;
    let cancelIdle = () => {};
    const go = () => {
      cancelIdle = whenIdle(() => {
        import("./runtime").then((m) => {
          if (!cancelled) stop = m.start();
        });
      }, 1500);
    };
    if (document.readyState === "complete") go();
    else window.addEventListener("load", go, { once: true });
    return () => {
      cancelled = true;
      cancelIdle();
      window.removeEventListener("load", go);
      stop?.();
    };
  }, []);
  return null;
}
