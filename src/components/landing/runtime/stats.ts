import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { RuntimeCtx } from "./index";

/**
 * Number tickers: count up once when the strip scrolls into view. The server renders the final value.
 * Technique after Magic UI "number-ticker" (MIT), done with a GSAP tween so the strip needs no hydration.
 */
export function initStats({ mm }: RuntimeCtx) {
  const els = gsap.utils.toArray<HTMLElement>("[data-ticker]");
  if (!els.length) return;
  mm.add("(prefers-reduced-motion: no-preference)", () => {
    els.forEach((el) => {
      const value = Number(el.dataset.ticker);
      const fmt = (n: number) => `${el.dataset.prefix ?? ""}${Math.round(n).toLocaleString("en-US")}${el.dataset.suffix ?? ""}`;
      const o = { v: 0 };
      el.textContent = fmt(0);
      ScrollTrigger.create({
        trigger: el,
        start: "top 92%",
        once: true,
        onEnter: () => gsap.to(o, { v: value, duration: 1.6, ease: "expo.out", onUpdate: () => {
            const v = fmt(o.v);
            if (el.textContent !== v) el.textContent = v;
          } }),
      });
    });
    return () => els.forEach((el) => (el.textContent = `${el.dataset.prefix ?? ""}${Number(el.dataset.ticker).toLocaleString("en-US")}${el.dataset.suffix ?? ""}`));
  });
}
