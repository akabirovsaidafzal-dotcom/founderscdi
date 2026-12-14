"use client";

import { useRef, useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { upload } from "@vercel/blob/client";
import { cx } from "./ui";

/** Uploads one file and returns its public URL (Vercel Blob in production, /public/uploads locally). */
export async function uploadFile(file: File, blob: boolean, onPct?: (pct: number) => void): Promise<string> {
  if (blob) {
    const r = await upload(`founders/${file.name}`, file, { access: "public", handleUploadUrl: "/api/admin/blob", onUploadProgress: (e) => onPct?.(Math.round(e.percentage)) });
    return r.url;
  }
  const fd = new FormData();
  fd.append("file", file);
  const r = await fetch("/api/admin/upload-local", { method: "POST", body: fd });
  // the web server itself can refuse a big file, and then the answer is a page rather than JSON
  if (r.status === 413) throw new Error("This file is too large. Please keep it under 100 MB.");
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(r.status === 501 ? "File storage isn’t connected yet. In Vercel: Storage → Blob → Create and connect it to this project, then redeploy. Until then, paste a link." : (d.error ?? "Upload failed"));
  return d.url;
}

/**
 * Upload a file and get back its public URL.
 * Production: straight to Vercel Blob (no size limit issues for MP3s).
 * Local development without Blob: saved into /public/uploads.
 */
export function UploadButton({ accept, onUploaded, label = "Upload", blob, className }: { accept: string; onUploaded: (url: string) => void; label?: string; blob: boolean; className?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [pct, setPct] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const go = async (file: File) => {
    setBusy(true);
    setErr(null);
    setPct(0);
    setDone(null);
    try {
      onUploaded(await uploadFile(file, blob, setPct));
      setDone(file.name);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  };
  return (
    <span className={cx("inline-flex flex-col", className)}>
      <button
        type="button"
        disabled={busy}
        onClick={() => ref.current?.click()}
        className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl border border-line-2 bg-card px-3.5 text-[13.5px] font-semibold hover:border-ink/40 disabled:opacity-60"
      >
        {busy ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
        {busy ? (pct ? `${pct}%` : "Uploading…") : label}
      </button>
      <input
        ref={ref}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) go(f);
          e.target.value = "";
        }}
      />
      {err ? <span className="mt-1 max-w-[340px] text-[12px] font-medium text-bad">{err}</span> : null}
      {done && !err ? <span className="mt-1 max-w-[240px] truncate text-[12px] font-medium text-ok">Uploaded: {done}</span> : null}
    </span>
  );
}
