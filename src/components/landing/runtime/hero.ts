import { gsap } from "gsap";
import { fmtPoints } from "./caps";
import type { RuntimeCtx } from "./index";

/**
 * Hero: the live Reading test, a ~12 s loop. Timer runs, evidence lights up, Q1–3 resolve with stamps,
 * IELTSPoints fly into the free-seat bar which counts up, then a soft reset. Paused while off-screen.
 * Cursor parallax on the headphones and pen, and the exam screen leans toward the cursor (desktop, fine pointer).
 */
export function initHero({ mm, caps }: RuntimeCtx) {
  const root = document.querySelector<HTMLElement>("[data-hero-demo]");
  if (!root) return;
  const goal = Number(root.dataset.goal) || 1_000_000;
  const from = Math.round(goal * 0.74);
  const to = Math.round(goal * 0.82);

  mm.add("(prefers-reduced-motion: no-preference)", () => {
    const q = gsap.utils.selector(root);
    const timer = q("[data-timer]")[0];
    const pts = q("[data-pts]")[0];
    const fill = q("[data-fill]")[0];
    const rows = q("[data-q]");
    const sents = q("[data-sent]");
    const parts = q(".l-particle");
    const source = q("[data-source]")[0];
    const sink = q("[data-sink]")[0];

    const start = 52 * 60 + 7;
    const clock = { s: start };
    const score = { v: from };
    // text is written only when what is shown changes (a write per frame would force layout every frame)
    const write = (el: Element, v: string) => {
      if (el.textContent !== v) el.textContent = v;
    };
    const paintClock = () => {
      const s = Math.max(0, Math.round(clock.s));
      write(timer, `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`);
    };
    const paintScore = () => write(pts, fmtPoints(Math.round(score.v / 1000) * 1000));
    const rel = (el: Element) => {
      const a = el.getBoundingClientRect();
      const b = root.getBoundingClientRect();
      return { x: a.left - b.left + a.width / 2 - 5, y: a.top - b.top + a.height / 2 - 5 };
    };
    const reset = () => {
      rows.forEach((r) => (r.dataset.state = "idle"));
      sents.forEach((s) => s.removeAttribute("data-on"));
      clock.s = start;
      score.v = from;
      paintClock();
      paintScore();
    };
    const stamp = (i: number) => rows[i].querySelector("[data-stamp]");
    const key = (i: number) => rows[i].querySelector("[data-key]");

    const tl = gsap.timeline({ repeat: -1, paused: true, defaults: { ease: "power3.out" } });
    // soft reset out of the finished picture the server rendered
    tl.to(q("[data-stamp], [data-key]"), { autoAlpha: 0, duration: 0.35 }, 0)
      .to(fill, { scaleX: from / goal, duration: 0.6, ease: "power2.inOut" }, 0)
      .call(reset, [], 0.36)
      .set(q("[data-strike]"), { scaleX: 0 }, 0.36)
      .to(clock, { s: start - 12, duration: 12, ease: "none", onUpdate: paintClock }, 0.36);

    tl.call(() => sents[0].setAttribute("data-on", "ok"), [], 1.1)
      .call(() => (rows[0].dataset.state = "ok"), [], 1.8)
      .fromTo(stamp(0), { autoAlpha: 0, scale: 0.4, rotate: -14 }, { autoAlpha: 1, scale: 1, rotate: 0, duration: 0.55, ease: "back.out(2.4)" }, 1.8)
      .fromTo(key(0), { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: 0.4 }, 2.0)

      .call(() => (rows[1].dataset.state = "bad"), [], 3.1)
      .fromTo(stamp(1), { autoAlpha: 0, scale: 0.4, rotate: 12 }, { autoAlpha: 1, scale: 1, rotate: 0, duration: 0.55, ease: "back.out(2.4)" }, 3.1)
      .fromTo(q("[data-strike]"), { scaleX: 0 }, { scaleX: 1, duration: 0.4, ease: "power2.inOut" }, 3.4)
      .fromTo(key(1), { autoAlpha: 0, x: -8 }, { autoAlpha: 1, x: 0, duration: 0.45 }, 3.75)

      .call(() => sents[1].setAttribute("data-on", "skip"), [], 4.6)
      .call(() => (rows[2].dataset.state = "skip"), [], 4.9)
      .fromTo(stamp(2), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5 }, 4.9)
      .fromTo(key(2), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5 }, 5.1);

    // IELTSPoints fly from the passage into the seat ticket
    tl.call(
      () => {
        const a = rel(source);
        const b = rel(sink);
        parts.forEach((p, i) => {
          const dx = (i - parts.length / 2) * 16;
          gsap.set(p, { x: a.x + dx, y: a.y, autoAlpha: 0, scale: 0.6 });
          gsap
            .timeline({ delay: i * 0.08 })
            .to(p, { autoAlpha: 1, scale: 1, duration: 0.15 })
            .to(p, { x: b.x, duration: 0.9, ease: "power2.in" }, 0.05)
            .to(p, { y: b.y, duration: 0.9, ease: "back.in(1.6)" }, 0.05)
            .to(p, { autoAlpha: 0, scale: 0.3, duration: 0.18 }, 0.9);
        });
      },
      [],
      6.1,
    )
      .to(score, { v: to, duration: 1.7, ease: "power2.out", onUpdate: paintScore }, 6.95)
      .to(fill, { scaleX: to / goal, duration: 1.7, ease: "power2.out" }, 6.95)
      .fromTo(sink, { scale: 1 }, { scale: 1.1, duration: 0.16, yoyo: true, repeat: 3, ease: "power1.inOut" }, 6.95)
      .to({}, { duration: 3.0 }); // hold the result, then loop

    // play only while on screen; an IntersectionObserver needs no layout read at start-up (a ScrollTrigger here
    // forced a full-page layout right after the timeline had written its first styles)
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? tl.play() : tl.pause()));
    io.observe(root);

    return () => {
      io.disconnect();
      tl.kill();
      gsap.killTweensOf(parts);
      gsap.set(parts, { clearProps: "all" });
      rows.forEach((r) => (r.dataset.state = r.dataset.final ?? "idle"));
      sents.forEach((s) => s.setAttribute("data-on", s.dataset.final ?? ""));
    };
  });

  // headphones and pen lean toward the cursor on a soft spring
  if (!caps.reduce && caps.desktop) {
    const a = root.querySelector("[data-float-a]");
    const b = root.querySelector("[data-float-b]");
    if (!a || !b) return;
    const ax = gsap.quickTo(a, "x", { duration: 1.1, ease: "elastic.out(1, 0.55)" });
    const ay = gsap.quickTo(a, "y", { duration: 1.1, ease: "elastic.out(1, 0.55)" });
    const bx = gsap.quickTo(b, "x", { duration: 1.3, ease: "elastic.out(1, 0.5)" });
    const by = gsap.quickTo(b, "y", { duration: 1.3, ease: "elastic.out(1, 0.5)" });
    const card = root.querySelector<HTMLElement>("[data-tilt]");
    mm.add("(min-width: 1024px) and (pointer: fine)", () => {
      // same resting angle as .l-demo in landing.css
      const tilt = { x: 3, y: -7 };
      const paint = () => {
        if (card) card.style.transform = `perspective(1400px) rotateX(${tilt.x.toFixed(2)}deg) rotateY(${tilt.y.toFixed(2)}deg)`;
      };
      const rx = gsap.quickTo(tilt, "x", { duration: 0.9, ease: "power3.out", onUpdate: paint });
      const ry = gsap.quickTo(tilt, "y", { duration: 0.9, ease: "power3.out", onUpdate: paint });
      const onMove = (e: PointerEvent) => {
        const nx = e.clientX / window.innerWidth - 0.5;
        const ny = e.clientY / window.innerHeight - 0.5;
        ax(nx * 36);
        ay(ny * 28);
        bx(nx * -24);
        by(ny * -20);
        rx(3 - ny * 7);
        ry(-7 + nx * 10);
      };
      window.addEventListener("pointermove", onMove, { passive: true });
      return () => {
        window.removeEventListener("pointermove", onMove);
        card?.style.removeProperty("transform");
      };
    });
  }
}
