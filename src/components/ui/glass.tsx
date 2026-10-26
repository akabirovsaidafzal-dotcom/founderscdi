"use client";

import { forwardRef, useEffect, useRef, type ComponentPropsWithoutRef, type ElementType } from "react";
import { cx } from "@/components/ui";

/*
 * GlassSurface — Founders' take on Apple's Liquid Glass, for chrome only (bars, floating controls,
 * cards, sheets, toasts). Never for reading passages, questions, answers or typing areas.
 *
 *  - frosted body: backdrop blur + saturation with a brand-tinted fill that follows day/night;
 *  - lensing at the edges: an SVG displacement filter (`#fcdi-lens`) on Chromium; elsewhere it falls
 *    back to plain frost (same hierarchy);
 *  - specular rim: a highlight that follows the pointer (CSS vars --gx/--gy), and tilts with scroll;
 *  - soft multi-layer shadow;
 *  - `flat`: the same look without backdrop blur, for small or numerous surfaces (keeps the number
 *    of live blurs on screen at three or fewer).
 * prefers-reduced-transparency → solid card; prefers-contrast: more → solid + stronger border.
 * Full notes: /GLASS.md.
 */

type Props<T extends ElementType> = { as?: T; flat?: boolean; tone?: "auto" | "dark"; interactive?: boolean } & ComponentPropsWithoutRef<T>;

export const GlassSurface = forwardRef(function GlassSurface<T extends ElementType = "div">({ as, flat, tone = "auto", interactive, className, ...rest }: Props<T>, outer: React.Ref<HTMLElement>) {
  const Tag = (as ?? "div") as ElementType;
  const inner = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const el = inner.current;
    if (!el || !interactive || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        el.style.setProperty("--gx", `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
        el.style.setProperty("--gy", `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
      });
    };
    el.addEventListener("pointermove", move);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("pointermove", move);
    };
  }, [interactive]);
  return (
    <Tag
      ref={(node: HTMLElement | null) => {
        inner.current = node;
        if (typeof outer === "function") outer(node);
        else if (outer) (outer as React.MutableRefObject<HTMLElement | null>).current = node;
      }}
      className={cx("glass", flat && "glass-flat", tone === "dark" && "glass-dark", className)}
      {...rest}
    />
  );
}) as <T extends ElementType = "div">(p: Props<T> & { ref?: React.Ref<HTMLElement> }) => React.ReactElement;

/**
 * The lens: displaces what is behind the glass near its edges (Chromium only: Safari and Firefox
 * ignore url() in backdrop-filter, so they keep the frosted fallback). Mount once per page.
 */
export function GlassDefs() {
  useEffect(() => {
    // Chromium supports SVG filters inside backdrop-filter; mark the document so CSS can opt in
    // Chrome, Edge, Opera and Samsung Internet all report "Chrome/"; Safari and Firefox do not
    const chromium = /Chrome\//.test(navigator.userAgent);
    const lowEnd = (navigator.hardwareConcurrency ?? 8) <= 4;
    document.documentElement.toggleAttribute("data-glass-lens", chromium && !lowEnd);
  }, []);
  return (
    <svg width="0" height="0" aria-hidden className="pointer-events-none absolute">
      <filter id="fcdi-lens" x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
        {/* a smooth radial map: strong at the rim, none in the middle — light bends at the edges like a lens */}
        <feImage
          href="data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Cdefs%3E%3CradialGradient id='g' cx='50%25' cy='50%25' r='70%25'%3E%3Cstop offset='55%25' stop-color='rgb(128,128,128)'/%3E%3Cstop offset='100%25' stop-color='rgb(200,60,128)'/%3E%3C/radialGradient%3E%3C/defs%3E%3Crect width='200' height='200' fill='url(%23g)'/%3E%3C/svg%3E"
          preserveAspectRatio="none"
          result="map"
        />
        <feDisplacementMap in="SourceGraphic" in2="map" scale="18" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
}
