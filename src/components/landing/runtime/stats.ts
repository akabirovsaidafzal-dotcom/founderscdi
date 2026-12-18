import { gsap } from "gsap";
import type { RuntimeCtx } from "./index";

/**
 * Number tickers: count up once when the strip scrolls into view. The server renders the final value.
 * Technique after Magic UI "number-ticker" (MIT), done with a GSAP tween so the strip needs no hydration.
 * An IntersectionObserver (not ScrollTrigger) and no text written until a number enters: nothing here forces
 * a layout while the runtime starts.
 */
export function initStats({ mm }: RuntimeCtx) {
  const els = gsap.utils.toArray<HTMLElement>("[data-ticker]");
  if (!els.length) return;
  mm.add("(prefers-reduced-motion: no-preference)", () => {
    const fmt = (el: HTMLElement, n: number) => `${el.dataset.prefix ?? ""}${Math.round(n).toLocaleString("en-US")}${el.dataset.suffix ?? ""}`;
    const tweens: gsap.core.Tween[] = [];
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          io.unobserve(e.target);
          const el = e.target as HTMLElement;
          const o = { v: 0 };
          tweens.push(
            gsap.to(o, {
              v: Number(el.dataset.ticker),
              duration: 1.6,
              ease: "expo.out",
              onUpdate: () => {
                const v = fmt(el, o.v);
                if (el.textContent !== v) el.textContent = v;
              },
            }),
          );
        }),
      { rootMargin: "0px 0px -8% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => {
      io.disconnect();
      tweens.forEach((t) => t.kill());
      els.forEach((el) => (el.textContent = fmt(el, Number(el.dataset.ticker))));
    };
  });
}
