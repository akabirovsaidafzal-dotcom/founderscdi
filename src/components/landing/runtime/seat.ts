import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { fmtPoints } from "./caps";
import type { RuntimeCtx } from "./index";

/** The free seat: pinned scrub on desktop (path draws, steps light up, ticket fills, "Booked"); staggered reveal on mobile. */
export function initSeat({ mm }: RuntimeCtx) {
  const root = document.querySelector<HTMLElement>("[data-seat]");
  if (!root) return;
  const q = gsap.utils.selector(root);
  const goal = Number(root.dataset.goal) || 1_000_000;

  // pinned only where the whole block fits under the header; shorter screens get the simple reveal
  mm.add("(min-width: 1024px) and (min-height: 820px) and (prefers-reduced-motion: no-preference)", () => {
    const path = q("[data-path]")[0];
    const items = q("[data-step]");
    const count = q("[data-ticket-pts]")[0];
    const mirror = q("[data-ticket-mirror]")[0];
    const score = { v: 0 };
    const activate = (p: number) => items.forEach((el, i) => el.toggleAttribute("data-active", p >= i * 0.33 + 0.03));
    activate(0);

    const tl = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: { trigger: root, start: "top top+=64", end: "+=140%", pin: true, scrub: 0.6, anticipatePin: 1, onUpdate: (s) => activate(s.progress),
        // the 3D seat pass is tracked inside the pinned block: re-measure it when the pin starts and ends
        onToggle: () => window.dispatchEvent(new Event("portal:refresh")) },
    });
    // 0-1000, not 0-1: GSAP rounds this property to whole px, so a unit path would jump instead of draw
    tl.fromTo(path, { strokeDashoffset: 1000 }, { strokeDashoffset: 0, duration: 1 }, 0)
      .fromTo(q("[data-ticket-fill]"), { scaleX: 0 }, { scaleX: 1, duration: 0.9 }, 0.05)
      .fromTo(score, { v: 0 }, { v: goal, duration: 0.9, onUpdate: () => {
            const v = fmtPoints(Math.round(score.v / 10000) * 10000);
            if (count.textContent !== v) {
              count.textContent = v;
              if (mirror) mirror.textContent = v;
            }
          } }, 0.05)
      .fromTo(q("[data-booked]"), { autoAlpha: 0, scale: 2.2, rotate: -24 }, { autoAlpha: 1, scale: 1, rotate: -12, duration: 0.1, ease: "back.out(2)" }, 0.92);
    items.forEach((el, i) => tl.fromTo(el, { y: 18, opacity: 0.5 }, { y: 0, opacity: 1, duration: 0.15, ease: "power2.out" }, i * 0.33));

    return () => {
      items.forEach((el) => el.setAttribute("data-active", ""));
      count.textContent = fmtPoints(goal);
      if (mirror) mirror.textContent = fmtPoints(goal);
    };
  });

  mm.add("(max-width: 1023px) and (prefers-reduced-motion: no-preference), (max-height: 819px) and (prefers-reduced-motion: no-preference)", () => {
    const els = q("[data-step], [data-ticket]");
    gsap.set(els, { y: 32, autoAlpha: 0 });
    ScrollTrigger.batch(els, {
      start: "top 92%",
      once: true,
      onEnter: (batch) => gsap.to(batch, { y: 0, autoAlpha: 1, duration: 0.8, stagger: 0.12, ease: "power3.out" }),
    });
  });
}
