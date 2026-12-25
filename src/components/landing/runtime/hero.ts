import { gsap } from "gsap";
import type { RuntimeCtx } from "./index";

/** Hero depth (desktop, fine pointer): the pop-ups drift with the cursor by their [data-depth] px, the ticket leans to it. */
export function initHero({ mm }: RuntimeCtx) {
  const root = document.querySelector<HTMLElement>("[data-hero]");
  if (!root) return;
  mm.add("(min-width: 1024px) and (pointer: fine) and (prefers-reduced-motion: no-preference)", () => {
    const layers = [...root.querySelectorAll<HTMLElement>("[data-depth]:not([data-3d])")].map((el) => ({
      d: Number(el.dataset.depth),
      x: gsap.quickTo(el, "x", { duration: 0.9, ease: "power3.out" }),
      y: gsap.quickTo(el, "y", { duration: 0.9, ease: "power3.out" }),
    }));
    const ticket = root.querySelector<HTMLElement>(".h-ticket");
    if (ticket) gsap.set(ticket, { transformPerspective: 1100 });
    const rx = ticket && gsap.quickTo(ticket, "rotationX", { duration: 0.8, ease: "power3.out" });
    const ry = ticket && gsap.quickTo(ticket, "rotationY", { duration: 0.8, ease: "power3.out" });
    const onMove = (e: PointerEvent) => {
      const nx = e.clientX / window.innerWidth - 0.5;
      const ny = e.clientY / window.innerHeight - 0.5;
      layers.forEach((l) => {
        l.x(nx * l.d);
        l.y(ny * Math.abs(l.d) * 0.7);
      });
      rx?.(ny * -10);
      ry?.(nx * 14);
    };
    root.addEventListener("pointermove", onMove, { passive: true });
    return () => root.removeEventListener("pointermove", onMove);
  });
}
