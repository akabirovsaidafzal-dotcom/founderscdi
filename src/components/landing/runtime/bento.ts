import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { RuntimeCtx } from "./index";

/**
 * Bento: tiles rise in batches (ScrollTrigger.batch), their demos loop only while on screen ([data-play]),
 * and on desktop a spotlight follows the cursor (--mx/--my; the red border beam is pure CSS on hover).
 * Spotlight after Magic UI "magic-card" (MIT), rewritten as two CSS variables + a radial gradient.
 */
export function initBento({ mm, caps }: RuntimeCtx) {
  const tiles = gsap.utils.toArray<HTMLElement>("[data-tile]");
  if (!tiles.length) return;

  mm.add("(prefers-reduced-motion: no-preference)", () => {
    gsap.set(tiles, { y: 40, autoAlpha: 0 });
    ScrollTrigger.batch(tiles, {
      start: "top 90%",
      once: true,
      onEnter: (batch) => gsap.to(batch, { y: 0, autoAlpha: 1, duration: 0.9, stagger: 0.1, ease: "power3.out", overwrite: true }),
    });
    const triggers = tiles.map((t) =>
      ScrollTrigger.create({ trigger: t, start: "top bottom", end: "bottom top", onToggle: (s) => t.toggleAttribute("data-play", s.isActive) }),
    );
    return () => {
      triggers.forEach((t) => t.kill());
      tiles.forEach((t) => t.removeAttribute("data-play"));
    };
  });

  if (!caps.coarse) {
    const onMove = (e: PointerEvent) => {
      const t = e.currentTarget as HTMLElement;
      const r = t.getBoundingClientRect();
      t.style.setProperty("--mx", `${e.clientX - r.left}px`);
      t.style.setProperty("--my", `${e.clientY - r.top}px`);
    };
    tiles.forEach((t) => t.addEventListener("pointermove", onMove, { passive: true }));
    mm.add("all", () => () => tiles.forEach((t) => t.removeEventListener("pointermove", onMove)));
  }
}
