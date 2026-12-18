import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { RuntimeCtx } from "./index";
import { whenNear } from "./caps";

/**
 * Final call to action: the big line reveals word by word (GSAP SplitText, imported on demand), the
 * primary button is magnetic (desktop), and hovering or pressing it bursts red IELTSPoints (DOM dots, no canvas).
 */
export function initFinal({ mm, caps }: RuntimeCtx) {
  const root = document.querySelector<HTMLElement>("[data-l-final]");
  if (!root) return;
  const title = root.querySelector<HTMLElement>("[data-final-title]");
  const btn = root.querySelector<HTMLElement>("[data-magnet]");

  mm.add("(prefers-reduced-motion: no-preference)", () => {
    let alive = true;
    let split: { revert: () => void } | null = null;
    let st: ScrollTrigger | null = null;
    // SplitText is loaded and run only when the final section comes near (it splits and measures the headline)
    const cancel = title
      ? whenNear(title, () =>
      import("gsap/SplitText").then(({ SplitText }) => {
        if (!alive) return;
        gsap.registerPlugin(SplitText);
        const s = SplitText.create(title, { type: "words,lines", mask: "lines", aria: "auto" });
        split = s;
        gsap.set(s.words, { yPercent: 110 });
        st = ScrollTrigger.create({
          trigger: title,
          start: "top 85%",
          once: true,
          onEnter: () => gsap.to(s.words, { yPercent: 0, duration: 1, stagger: 0.05, ease: "power4.out" }),
        });
      }),
        )
      : () => {};
    return () => {
      alive = false;
      cancel();
      st?.kill();
      split?.revert();
    };
  });

  if (!btn) return;
  const burst = (n: number) => {
    if (caps.reduce) return;
    const host = btn.parentElement!;
    for (let i = 0; i < n; i++) {
      const dot = document.createElement("span");
      dot.className = "l-burst";
      dot.setAttribute("aria-hidden", "true");
      const big = i % 4 === 0;
      host.appendChild(dot);
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.5;
      const d = 60 + Math.random() * 90;
      gsap.fromTo(
        dot,
        { x: 0, y: 0, scale: big ? 1.4 : 0.8, autoAlpha: 1 },
        { x: Math.cos(a) * d, y: Math.sin(a) * d - 20, scale: 0, autoAlpha: 0, duration: 0.8 + Math.random() * 0.4, ease: "power3.out", onComplete: () => dot.remove() },
      );
    }
  };
  let last = 0;
  const onEnter = () => {
    const now = performance.now();
    if (now - last > 900) burst(10);
    last = now;
  };
  const onDown = () => burst(18);
  btn.addEventListener("pointerenter", onEnter);
  btn.addEventListener("pointerdown", onDown);

  mm.add("(min-width: 1024px) and (pointer: fine) and (prefers-reduced-motion: no-preference)", () => {
    const x = gsap.quickTo(btn, "x", { duration: 0.6, ease: "elastic.out(1, 0.45)" });
    const y = gsap.quickTo(btn, "y", { duration: 0.6, ease: "elastic.out(1, 0.45)" });
    const zone = btn.parentElement!;
    const move = (e: PointerEvent) => {
      const r = btn.getBoundingClientRect();
      x((e.clientX - (r.left + r.width / 2)) * 0.35);
      y((e.clientY - (r.top + r.height / 2)) * 0.35);
    };
    const reset = () => {
      x(0);
      y(0);
    };
    zone.addEventListener("pointermove", move, { passive: true });
    zone.addEventListener("pointerleave", reset);
    return () => {
      zone.removeEventListener("pointermove", move);
      zone.removeEventListener("pointerleave", reset);
      gsap.set(btn, { clearProps: "transform" });
    };
  });

  mm.add("all", () => () => {
    btn.removeEventListener("pointerenter", onEnter);
    btn.removeEventListener("pointerdown", onDown);
  });
}
