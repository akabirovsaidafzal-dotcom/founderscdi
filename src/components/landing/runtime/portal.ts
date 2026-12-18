import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { RuntimeCtx } from "./index";
import { whenIdle } from "./caps";

/**
 * Loads the 3D layer (three/webgpu + PortalGL, its own chunk) when the first 3D frame comes within a screen of
 * the viewport, on capable devices only. Everyone else keeps the posters inside the same frames: nothing to load.
 * html[data-portal] says which: "on" (3D drawn), "off" (posters, with the reason in data-portal-why).
 */
export function initPortal({ caps, cleanups, lenis }: RuntimeCtx) {
  const root = document.documentElement;
  const slots = document.querySelectorAll("[data-3d]");
  if (!slots.length) return;
  if (!caps.can3d) {
    root.dataset.portal = "off";
    root.dataset.portalWhy = caps.why3d;
    return;
  }
  let stop: (() => void) | undefined;
  let dead = false;
  let cancelIdle = () => {};
  const off = (why: string) => {
    stop?.();
    stop = undefined;
    root.dataset.portal = "off";
    root.dataset.portalWhy = why;
  };
  const io = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      cancelIdle = whenIdle(() => {
        import("../portal")
          .then((m) =>
            m.mountPortal({
              desktop: caps.desktop,
              velocity: () => lenis?.velocity ?? 0,
              onTick: (fn) => {
                gsap.ticker.add(fn);
                return () => gsap.ticker.remove(fn);
              },
              onFail: (why) => queueMicrotask(() => off(why)),
            }),
          )
          .then((s) => {
            if (dead) s();
            else stop = s;
          })
          .catch((err) => {
            console.warn("3D layer unavailable, showing posters:", err);
            off("init failed");
          });
      }, 1500);
    },
    { rootMargin: "100% 0px" },
  );
  slots.forEach((s) => io.observe(s));
  // pins and late layout shifts move the frames: tell the trackers
  const onRefresh = () => window.dispatchEvent(new Event("portal:refresh"));
  ScrollTrigger.addEventListener("refresh", onRefresh);
  cleanups.push(() => {
    dead = true;
    io.disconnect();
    cancelIdle();
    ScrollTrigger.removeEventListener("refresh", onRefresh);
    stop?.();
  });
}
