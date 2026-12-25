"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef } from "react";

/**
 * The pen's entrance: up from the notebook to the headline, along the line it draws under "IELTS.", and back to rest.
 * Measured on the page, so the nib meets the ink at every size. Until this runs (or if it never does) landing.css
 * simply slides the pen in and draws the line; with reduced motion both are just there.
 */
export function HeroPen() {
  const pen = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = pen.current;
    const ink = document.querySelector<SVGPathElement>("[data-ink]");
    if (!el || !ink || window.matchMedia("(prefers-reduced-motion: reduce)").matches || window.scrollY > 200) return;
    // too late to take over: the simple entrance is already playing
    if (el.getAnimations().some((a) => Number(a.currentTime) > 1150)) return;

    const rest = el.getBoundingClientRect();
    const own = el.getAnimations()[0];
    // where the pen rests, without the offset of its waiting animation
    const base = el.offsetParent!.getBoundingClientRect();
    const x0 = base.left + el.offsetLeft, y0 = base.top + el.offsetTop;
    const len = ink.getTotalLength();
    const m = ink.getScreenCTM();
    if (!m || !rest.width) return;
    // the nib's tip inside the picture
    const tip = { x: rest.width * 0.045, y: 2 };
    const N = 14;
    // close to the headline the pen comes nearer: long enough that its cut end always stays below the edge
    const stage = el.closest("section")!.getBoundingClientRect();
    const near = Math.max(1, (stage.bottom - m.f + 60) / rest.height).toFixed(3);
    const at = (i: number) => {
      const p = ink.getPointAtLength((len * i) / N).matrixTransform(m);
      return `translate(${(p.x - x0 - tip.x).toFixed(1)}px, ${(p.y - y0 - tip.y).toFixed(1)}px)`;
    };
    const wait = Math.max(0, 1050 - Number(own?.currentTime ?? 0));
    const T = 2700, write = [0.3, 0.68] as const;
    const frames: Keyframe[] = [
      { offset: 0, opacity: 0, transform: `translate(0px, ${Math.round(rest.height * 0.5)}px) rotate(18deg) scale(1)` },
      { offset: 0.06, opacity: 1 },
      { offset: write[0] - 0.02, transform: `${at(0)} translateY(14px) rotate(-6deg) scale(${near})`, easing: "ease-out" },
      ...Array.from({ length: N + 1 }, (_, i) => ({ offset: write[0] + ((write[1] - write[0]) * i) / N, transform: `${at(i)} rotate(${(Math.sin(i * 1.3) * 2.5 - 4).toFixed(1)}deg) scale(${near})`, easing: "linear" })),
      { offset: 0.74, transform: `${at(N)} translate(26px, -10px) rotate(9deg) scale(${near})`, easing: "cubic-bezier(.5,0,.15,1)" },
      { offset: 1, opacity: 1, transform: "none" },
    ];
    el.style.animation = "none";
    ink.style.animation = "none";
    el.style.zIndex = "30";
    const fly = el.animate(frames, { duration: T, delay: wait, easing: "cubic-bezier(.4,0,.2,1)", fill: "backwards" });
    const draw = ink.animate([{ strokeDashoffset: 1.1, offset: 0 }, { strokeDashoffset: 1.1, offset: write[0] }, { strokeDashoffset: 1, offset: write[0] }, { strokeDashoffset: 0, offset: write[1] }, { strokeDashoffset: 0, offset: 1 }], { duration: T, delay: wait, easing: "cubic-bezier(.4,0,.2,1)", fill: "backwards" });
    return () => {
      fly.cancel();
      draw.cancel();
    };
  }, []);
  return (
    <span ref={pen} className="h-in">
      <img src="/hero/pen.webp" alt="" width={421} height={1300} decoding="async" draggable={false} />
    </span>
  );
}
