import { gsap } from "gsap";
import type { RuntimeCtx } from "./index";
import { whenNear } from "./caps";

/**
 * Learning world: parallax layers, the character walking the route (MotionPathPlugin, imported on demand)
 * in step with the scroll, pins popping as it passes them. (The island itself is left untransformed: on capable
 * devices the 3D layer tracks it as an image plane, and PortalGL can't follow a transformed host.)
 */
export function initWorld({ mm, caps }: RuntimeCtx) {
  const root = document.querySelector<HTMLElement>("[data-world]");
  if (!root) return;
  const q = gsap.utils.selector(root);
  const stage = q("[data-world-stage]")[0];
  const walker = q("[data-walker]")[0];
  const trail = q("[data-world-trail]")[0] as unknown as SVGPathElement;
  const pins = q("[data-pin]");

  // parallax: cheap transforms, skipped on low-end/touch devices and with reduced motion
  if (!caps.lowEnd) {
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const st = { trigger: root, start: "top bottom", end: "bottom top", scrub: 0.5 };
      gsap.fromTo(q("[data-world-back]"), { yPercent: -10 }, { yPercent: 10, ease: "none", scrollTrigger: st });
      gsap.fromTo(q("[data-world-front]"), { yPercent: 18 }, { yPercent: -18, ease: "none", scrollTrigger: st });
    });
  }

  mm.add("(prefers-reduced-motion: no-preference)", () => {
    let alive = true;
    let undo = () => {};
    // the plugin is loaded (and the walker placed) only when the island comes near
    const cancel = whenNear(root, () => import("gsap/MotionPathPlugin").then(({ MotionPathPlugin }) => {
      if (!alive) return;
      gsap.registerPlugin(MotionPathPlugin);
      const raw = MotionPathPlugin.cacheRawPathMeasurements(MotionPathPlugin.getRawPath(trail));
      gsap.set(walker, { left: 0, top: 0 });
      gsap.set(pins, { scale: 0, autoAlpha: 0, transformOrigin: "50% 100%" });
      const shown = pins.map(() => false);

      const place = (p: number) => {
        const k = stage.clientWidth / 1000;
        const pt = MotionPathPlugin.getPositionOnPath(raw, p) as { x: number; y: number };
        gsap.set(walker, { x: pt.x * k, y: pt.y * k, rotation: Math.sin(p * 70) * 4 });
        trail.style.strokeDashoffset = String(1 - p);
        pins.forEach((pin, i) => {
          const on = p >= Number(pin.dataset.at);
          if (on === shown[i]) return;
          shown[i] = on;
          gsap.to(pin, on ? { scale: 1, autoAlpha: 1, duration: 0.55, ease: "back.out(2.2)" } : { scale: 0, autoAlpha: 0, duration: 0.25, ease: "power2.in" });
        });
      };
      const state = { p: 0 };
      const tween = gsap.fromTo(
        state,
        { p: 0 },
        {
          p: 1,
          ease: "none",
          onUpdate: () => place(state.p),
          scrollTrigger: { trigger: stage, start: "top 85%", end: caps.desktop ? "bottom 25%" : "bottom 55%", scrub: caps.lowEnd ? true : 0.8, invalidateOnRefresh: true },
        },
      );
      place(tween.progress());
      const onResize = () => place(state.p);
      window.addEventListener("resize", onResize);
      undo = () => {
        window.removeEventListener("resize", onResize);
        tween.kill();
        trail.style.strokeDashoffset = "0";
        gsap.set(pins, { clearProps: "transform,opacity,visibility" });
        gsap.set(walker, { clearProps: "transform", left: "26.2%", top: "31%" });
      };
    }));
    return () => {
      alive = false;
      cancel();
      undo();
    };
  });
}
