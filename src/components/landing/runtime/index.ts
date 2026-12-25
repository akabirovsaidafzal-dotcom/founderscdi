import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { readCaps } from "./caps";
import { initStats } from "./stats";
import { initSeat } from "./seat";
import { initWorld } from "./world";
import { initNews } from "./news";
import { initFinal } from "./final";
import { initPortal } from "./portal";
import { initReveal } from "./reveal";

gsap.registerPlugin(ScrollTrigger);
// no re-measure on mobile address-bar resizes (keeps scroll steady); still on load, fonts and real resizes
ScrollTrigger.config({ ignoreMobileResize: true });

/**
 * The landing page's motion runtime. Loaded once, after the page has painted and hydrated (see boot.tsx),
 * so it never competes with LCP. The sections are plain server HTML in their finished state; this module
 * rewinds and plays them. One Lenis instance, driven by GSAP's ticker, keeps ScrollTrigger in step.
 * Returns a cleanup that reverts every tween, trigger, pin and listener.
 */
export function start(): () => void {
  const tStart = performance.now();
  // from here on everything is measured and pinned: lay the whole page out (landing.css, content-visibility)
  document.documentElement.dataset.motion = "on";
  const caps = readCaps();
  const cleanups: (() => void)[] = [];
  const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s);

  let lenis: Lenis | null = null;
  // smooth wheel scrolling runs on the main thread: touch screens and weak computers keep the browser's own, lighter scrolling
  if (!caps.lowEnd) {
    lenis = new Lenis({ lerp: 0.12, smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    const raf = (t: number) => lenis!.raf(t * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    cleanups.push(() => {
      gsap.ticker.remove(raf);
      lenis!.destroy();
    });
  }

  const mm = gsap.matchMedia();
  cleanups.push(() => mm.revert());

  // header: roomy and clear at the very top, compact with a blurred black bar once you scroll
  const header = $("[data-l-header]");
  const bar = $("[data-l-progress]");
  mm.add("all", () => {
    if (bar) gsap.to(bar, { scaleX: 1, ease: "none", scrollTrigger: { start: 0, end: "max", scrub: caps.reduce ? true : 0.3 } });
    if (header) {
      header.setAttribute("data-top", "");
      ScrollTrigger.create({ start: 24, end: "max", onToggle: (s) => header.toggleAttribute("data-top", !s.isActive && s.progress < 1) });
      return () => header.removeAttribute("data-top");
    }
  });

  // the header's exam clock counts down from 60:00 (text changes once a second; decorative, aria-hidden)
  const clock = $("[data-l-clock]");
  if (clock && !caps.reduce) {
    let left = 3600;
    const id = window.setInterval(() => {
      left = left > 0 ? left - 1 : 3600;
      clock.textContent = `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`;
    }, 1000);
    cleanups.push(() => clearInterval(id));
  }

  // in-page anchors: smooth with Lenis; focus moves to the section for keyboard and screen-reader users
  const onClick = (e: MouseEvent) => {
    const a = (e.target as HTMLElement).closest?.("a[href^='#']") as HTMLAnchorElement | null;
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const id = a.getAttribute("href")!.slice(1);
    const target = id ? document.getElementById(id) : null;
    if (!target) return;
    e.preventDefault();
    const done = () => {
      if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
      target.focus({ preventScroll: true });
      history.replaceState(null, "", `#${id}`);
    };
    if (lenis) lenis.scrollTo(target, { offset: -64, duration: 1.1, onComplete: done });
    else {
      target.scrollIntoView();
      done();
    }
  };
  document.addEventListener("click", onClick);
  cleanups.push(() => document.removeEventListener("click", onClick));

  // Sections start one per task (yielding in between), so starting the runtime never makes one long task.
  // ScrollTrigger measures once at the end instead of after every section.
  // ?rt-debug: how long each section's start takes (window.__rtTiming)
  const timing: [string, number][] | null = location.search.includes("rt-debug") ? [] : null;
  if (timing) (window as unknown as { __rtTiming: typeof timing }).__rtTiming = timing;
  const ctx: RuntimeCtx = { mm, caps, cleanups, lenis };
  const inits = [initReveal, initStats, initSeat, initWorld, initNews, initFinal, initPortal];
  let stopped = false;
  let timer = 0;
  const next = () => {
    if (stopped) return;
    const init = inits.shift();
    if (!init) {
      // positions change once web fonts have arrived; images have fixed sizes
      document.fonts?.ready.then(() => {
        if (stopped) return;
        const t0 = performance.now();
        ScrollTrigger.refresh();
        if (timing) timing.push(["refresh", Math.round(performance.now() - t0)]);
      });
      return;
    }
    try {
      const t0 = performance.now();
      init(ctx);
      if (timing) timing.push([init.name, Math.round(performance.now() - t0)]);
    } catch (err) {
      // one section's motion failing must never break the page: its static picture stays
      console.error(err);
    }
    timer = window.setTimeout(next, 0);
  };
  if (timing) timing.push(["start", Math.round(performance.now() - tStart)]);
  // the first section starts in its own task too, so loading the chunk + this setup stay one short task
  timer = window.setTimeout(next, 0);

  return () => {
    stopped = true;
    clearTimeout(timer);
    cleanups.splice(0).reverse().forEach((c) => c());
  };
}

export type RuntimeCtx = { mm: gsap.MatchMedia; caps: ReturnType<typeof readCaps>; cleanups: (() => void)[]; lenis: Lenis | null };
