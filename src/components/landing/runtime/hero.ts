import { gsap } from "gsap";
import type { RuntimeCtx } from "./index";

/** The three hero objects drift with the cursor by their [data-depth] px (desktop, fine pointer). */
export function initHero({ mm }: RuntimeCtx) {
  const root = document.querySelector<HTMLElement>("[data-hero]");
  if (!root) return;
  mm.add("(min-width: 1024px) and (pointer: fine) and (prefers-reduced-motion: no-preference)", () => {
    const layers = [...root.querySelectorAll<HTMLElement>("[data-depth]")].map((el) => ({
      d: Number(el.dataset.depth),
      x: gsap.quickTo(el, "x", { duration: 1.1, ease: "power3.out" }),
      y: gsap.quickTo(el, "y", { duration: 1.1, ease: "power3.out" }),
    }));
    const move = (e: PointerEvent) => {
      const nx = e.clientX / window.innerWidth - 0.5;
      const ny = e.clientY / window.innerHeight - 0.5;
      layers.forEach((l) => {
        l.x(nx * l.d * 2);
        l.y(ny * Math.abs(l.d));
      });
    };
    root.addEventListener("pointermove", move, { passive: true });
    return () => root.removeEventListener("pointermove", move);
  });
}
