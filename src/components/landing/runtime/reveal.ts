import { gsap } from "gsap";
import type { RuntimeCtx } from "./index";
import { whenNear } from "./caps";

/**
 * Scroll reveals for everything marked data-r (styles in landing.css). Only what is still below the screen when
 * the runtime starts is hidden ([data-wait]), so nothing the visitor is already looking at ever blinks.
 * The observer reports positions itself: no layout read at start-up. Titles come in word by word (SplitText,
 * loaded when the first one is near) and are put back to plain text afterwards, so they re-wrap on resize.
 */
export function initReveal({ mm }: RuntimeCtx) {
  const els = gsap.utils.toArray<HTMLElement>("[data-r]");
  if (!els.length) return;

  mm.add("(prefers-reduced-motion: no-preference)", () => {
    let alive = true;
    const undo: (() => void)[] = [];

    const playTitle = async (el: HTMLElement) => {
      try {
        const { SplitText } = await import("gsap/SplitText");
        if (!alive) return;
        gsap.registerPlugin(SplitText);
        const split = SplitText.create(el, { type: "words,lines", mask: "lines", linesClass: "l-split", aria: "none" });
        const tween = gsap.from(split.words, { yPercent: 115, duration: 1, stagger: 0.045, ease: "power4.out", onComplete: () => split.revert() });
        undo.push(() => {
          tween.kill();
          split.revert();
        });
      } finally {
        // whatever happens, the heading is shown
        el.removeAttribute("data-wait");
      }
    };

    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          const el = e.target as HTMLElement;
          if (e.isIntersecting) {
            io.unobserve(el);
            if (!el.hasAttribute("data-wait")) return;
            if (el.dataset.r === "title") void playTitle(el);
            else el.removeAttribute("data-wait");
          } else if (e.boundingClientRect.top > window.innerHeight) el.setAttribute("data-wait", "");
        }),
      // everything above the screen counts as seen, so a fast jump never leaves something hidden behind it
      { rootMargin: "1000000px 0px -12% 0px" },
    );
    els.forEach((el) => io.observe(el));

    // fetch the plugin before the first title needs it
    const first = els.find((el) => el.dataset.r === "title");
    if (first) undo.push(whenNear(first, () => void import("gsap/SplitText")));

    return () => {
      alive = false;
      io.disconnect();
      undo.forEach((u) => u());
      els.forEach((el) => el.removeAttribute("data-wait"));
    };
  });
}
