"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { cx } from "./ui";

/**
 * Library covers: the image is resized and converted by Next (AVIF/WebP for the card's width) and only
 * appears once it has fully loaded, fading in over a blurred preview or a soft shimmer. No more pictures
 * painting in strips while they download.
 */
export function CoverImage({ src, blur, alt = "", sizes, className, priority }: { src: string; blur?: string; alt?: string; sizes: string; className?: string; priority?: boolean }) {
  const [loaded, setLoaded] = useState(false);
  // once the picture has faded in, the placeholder is removed: a hidden shimmer or blur still repaints every frame
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (!loaded) return;
    const t = setTimeout(() => setGone(true), 600);
    return () => clearTimeout(t);
  }, [loaded]);
  return (
    <div className={cx("relative overflow-hidden bg-paper-2", className)}>
      {gone ? null : blur ? (
        // the 16 px preview, scaled up and blurred, fills the space instantly
        // eslint-disable-next-line @next/next/no-img-element
        <img src={blur} alt="" aria-hidden className={cx("absolute inset-0 h-full w-full scale-110 object-cover blur-xl transition-opacity duration-500", loaded && "opacity-0")} />
      ) : (
        <div aria-hidden className={cx("skeleton absolute inset-0 rounded-none transition-opacity duration-500", loaded && "opacity-0")} />
      )}
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        priority={priority}
        // self-hosted uploads are served by nginx, which the image resizer can't reach; they're stored already small (WebP)
        unoptimized={src.startsWith("/uploads/")}
        onLoad={() => setLoaded(true)}
        className={cx("object-cover transition-[opacity,transform] duration-500 ease-[cubic-bezier(.22,1,.36,1)] group-hover:scale-105", loaded ? "opacity-100" : "opacity-0")}
      />
    </div>
  );
}
