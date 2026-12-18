"use client";

/* eslint-disable @next/next/no-img-element */
import { useRef, useState, useTransition } from "react";
import { ImageIcon, Loader2, Sparkles, X } from "lucide-react";
import { UploadButton } from "@/components/upload-button";
import { inputClass } from "@/components/ui";
import { generateCover } from "./cover-actions";

/** Cover image: paste a link, upload a picture, or (optional) let the AI draw one from the article's topic. */
export function CoverField({ name, defaultValue, defaultBlur, blob, ai }: { name: string; defaultValue?: string; defaultBlur?: string; blob: boolean; ai: boolean }) {
  const [v, setV] = useState(defaultValue ?? "");
  const [blurUrl, setBlurUrl] = useState(defaultBlur ?? "");
  // sites that send no CORS headers refuse an anonymous-CORS load: show the picture plainly then (no blur copy)
  const [noCors, setNoCors] = useState<string | null>(null);
  // 16 px wide copy of the cover, stored with the item and shown blurred while the real picture loads
  const makeBlur = (img: HTMLImageElement) => {
    try {
      const w = 16;
      const h = Math.max(1, Math.round((img.naturalHeight / img.naturalWidth) * w));
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      c.getContext("2d")!.drawImage(img, 0, 0, w, h);
      setBlurUrl(c.toDataURL("image/webp", 0.6));
    } catch {
      setBlurUrl(""); // picture from a site that doesn't allow it: the shimmer is used instead
    }
  };
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const ref = useRef<HTMLDivElement>(null);
  const make = () =>
    start(async () => {
      setErr(null);
      const form = ref.current?.closest("form");
      const fd = form ? new FormData(form) : new FormData();
      const r = await generateCover({ title: String(fd.get("title") ?? ""), summary: String(fd.get("summary") ?? ""), body: String(fd.get("body") ?? "") });
      if (r.ok) setV(r.url);
      else setErr(r.error);
    });
  return (
    <div ref={ref} className="space-y-2">
      <div className="flex flex-wrap items-start gap-2">
        <input type="hidden" name="coverBlur" value={v ? blurUrl : ""} />
        <input name={name} value={v} onChange={(e) => setV(e.target.value)} placeholder="https:// — or upload / generate" className={`${inputClass} min-w-0 flex-1`} />
        <UploadButton accept="image/*" blob={blob} onUploaded={setV} />
        {ai ? (
          <button
            type="button"
            onClick={make}
            disabled={pending}
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-ink px-3.5 text-[13.5px] font-semibold text-white transition hover:bg-ink-2 disabled:opacity-70"
          >
            {pending ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
            {pending ? "Drawing… (about 20 s)" : "Generate with AI"}
          </button>
        ) : null}
      </div>
      {err ? <p className="text-[12.5px] font-semibold text-bad">{err}</p> : null}
      {v ? (
        <div className="relative w-full max-w-[320px] overflow-hidden rounded-xl border border-line bg-paper-2">
          <img
            key={v + (noCors === v ? "#plain" : "")}
            src={v}
            alt="Cover preview"
            crossOrigin={noCors === v ? undefined : "anonymous"}
            onLoad={(e) => (noCors === v ? setBlurUrl("") : makeBlur(e.currentTarget))}
            onError={() => (noCors === v ? setErr("This picture could not be loaded. Check the link.") : setNoCors(v))}
            className="aspect-[16/8] w-full object-cover" />
          <button type="button" onClick={() => setV("")} aria-label="Remove cover" className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-[#1f2023]/70 text-[#fff] hover:bg-[#1f2023]">
            <X size={14} />
          </button>
        </div>
      ) : (
        <p className="flex items-center gap-1.5 text-[12px] text-muted">
          <ImageIcon size={13} /> Optional. Without a cover, the library shows a plain card.{ai ? " The AI draws a picture from the title and text." : ""}
        </p>
      )}
    </div>
  );
}
