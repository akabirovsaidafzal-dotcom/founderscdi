"use client";

/*
 * next/image loader. Files uploaded by staff live outside the app (/var/lib/founderscdi/uploads)
 * and are served by nginx at /uploads/…; Next's optimizer can't see them and answered 404,
 * so those images never showed. They are passed through as-is; everything else is optimized as before.
 */
export default function imageLoader({ src, width, quality }: { src: string; width: number; quality?: number }) {
  if (src.startsWith("/uploads/")) return src;
  return `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=${quality ?? 75}`;
}
