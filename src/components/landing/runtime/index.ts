import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { readCaps } from "./caps";
import { initHero } from "./hero";
import { initStats } from "./stats";
import { initSeat } from "./seat";
import { initBento } from "./bento";
import { initWorld } from "./world";
import { initNews } from "./news";
import { initFinal } from "./final";

gsap.registerPlugin(ScrollTrigger);

/**
 * The landing page's motion runtime. Loaded once, after the page has painted and hydrated (see boot.tsx),
 * so it never competes with LCP. The sections are plain server HTML in their finished state; this module
 * rewinds and plays them. One Lenis instance, driven by GSAP's ticker, keeps ScrollTrigger in step.
 * Returns a cleanup that reverts every tween, trigger, pin and listener.
 */
export function start(): () => void {
  const caps = readCaps();
  const cleanups: (() => void)[] = [];
  const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s);

  let lenis: Lenis | null = null;
  if (!caps.reduce) {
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
      ScrollTrigger.create({ start: 24, end: "max", onToggle: (s) => header.toggleAttribute("data-top", !s.isActive) });
      return () => header.removeAttribute("data-top");
    }
  });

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

  const ctx = { mm, caps, cleanups };
  for (const init of [initHero, initStats, initSeat, initBento, initWorld, initNews, initFinal]) {
    try {
      init(ctx);
    } catch (err) {
      // one section's motion failing must never break the page: its static picture stays
      console.error(err);
    }
  }

  // positions change once web fonts and pictures arrive
  const refresh = () => ScrollTrigger.refresh();
  document.fonts?.ready.then(refresh);
  if (document.readyState === "complete") requestAnimationFrame(refresh);
  else window.addEventListener("load", refresh, { once: true });

  return () => cleanups.splice(0).reverse().forEach((c) => c());
}

export type RuntimeCtx = { mm: gsap.MatchMedia; caps: ReturnType<typeof readCaps>; cleanups: (() => void)[] };
