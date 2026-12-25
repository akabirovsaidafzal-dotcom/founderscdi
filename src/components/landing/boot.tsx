"use client";

import { useEffect } from "react";
import { whenIdle } from "./runtime/caps";

const WAKE = ["pointermove", "pointerdown", "keydown", "wheel", "touchstart", "scroll"] as const;

/**
 * Starts the landing page's motion runtime (GSAP, ScrollTrigger, Lenis: a separate chunk) after the page has
 * loaded, at the visitor's first interaction or after a few quiet seconds, whichever comes first. Until then
 * the page is its finished server picture, so nothing is missing; the first paint, LCP and the main thread
 * during start-up are left alone.
 */
export function LandingBoot() {
  useEffect(() => {
    // weak phones and data saver: the finished server page is all they get, so nothing ever competes with scrolling
    const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
    if ((nav.deviceMemory ?? 8) <= 4 || nav.connection?.saveData) return;
    let stop: (() => void) | undefined;
    let started = false;
    let cancelled = false;
    let cancelIdle = () => {};
    let quiet = 0;

    const run = () => {
      if (started || cancelled) return;
      started = true;
      unlisten();
      import("./runtime").then((m) => {
        if (!cancelled) stop = m.start();
      });
    };
    const unlisten = () => {
      WAKE.forEach((e) => window.removeEventListener(e, run));
      clearTimeout(quiet);
      cancelIdle();
    };
    const armed = () => {
      WAKE.forEach((e) => window.addEventListener(e, run, { once: true, passive: true }));
      quiet = window.setTimeout(() => (cancelIdle = whenIdle(run, 2000)), 5000);
    };
    if (document.readyState === "complete") armed();
    else window.addEventListener("load", armed, { once: true });

    return () => {
      cancelled = true;
      window.removeEventListener("load", armed);
      unlisten();
      stop?.();
    };
  }, []);
  return null;
}
