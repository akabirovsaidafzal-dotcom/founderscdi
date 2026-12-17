import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { RuntimeCtx } from "./index";

/**
 * News: cover pictures settle from a slight zoom as the grid comes into view (CSS transition on [data-in]),
 * and on desktop a red "Read" pill follows the cursor over a card. Links are untouched.
 */
export function initNews({ mm, caps }: RuntimeCtx) {
  const root = document.querySelector<HTMLElement>("[data-l-news]");
  if (!root) return;

  mm.add("(prefers-reduced-motion: no-preference)", () => {
    root.removeAttribute("data-in");
    const st = ScrollTrigger.create({ trigger: root, start: "top 85%", once: true, onEnter: () => root.setAttribute("data-in", "") });
    return () => {
      st.kill();
      root.setAttribute("data-in", "");
    };
  });

  if (caps.coarse || caps.reduce) return;
  const pill = root.querySelector<HTMLElement>("[data-read-pill]");
  if (!pill) return;
  mm.add("(min-width: 1024px) and (pointer: fine)", () => {
    gsap.set(pill, { xPercent: -50, yPercent: -50, scale: 0, autoAlpha: 0 });
    const x = gsap.quickTo(pill, "x", { duration: 0.45, ease: "power3.out" });
    const y = gsap.quickTo(pill, "y", { duration: 0.45, ease: "power3.out" });
    const cards = gsap.utils.toArray<HTMLElement>("a", root.querySelector("ul") ?? root);
    const move = (e: PointerEvent) => {
      x(e.clientX);
      y(e.clientY);
    };
    const enter = (e: PointerEvent) => {
      gsap.set(pill, { x: e.clientX, y: e.clientY });
      gsap.to(pill, { scale: 1, autoAlpha: 1, duration: 0.35, ease: "back.out(2)" });
    };
    const leave = () => gsap.to(pill, { scale: 0, autoAlpha: 0, duration: 0.25 });
    cards.forEach((c) => {
      c.addEventListener("pointerenter", enter);
      c.addEventListener("pointermove", move, { passive: true });
      c.addEventListener("pointerleave", leave);
    });
    return () =>
      cards.forEach((c) => {
        c.removeEventListener("pointerenter", enter);
        c.removeEventListener("pointermove", move);
        c.removeEventListener("pointerleave", leave);
      });
  });
}
