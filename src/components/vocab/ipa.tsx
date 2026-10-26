"use client";

import { useEffect, useState } from "react";
import { Volume2 } from "lucide-react";
import { cx } from "@/components/ui";

const cache = new Map<string, string>();

export function sayAloud(text: string) {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const voices = window.speechSynthesis.getVoices();
  const v = voices.find((x) => /en-GB/i.test(x.lang)) ?? voices.find((x) => /^en/i.test(x.lang));
  if (v) u.voice = v;
  u.lang = v?.lang ?? "en-GB";
  u.rate = 0.9;
  window.speechSynthesis.speak(u);
}

/** Shows the IPA transcription; looks it up when the word doesn't have one stored. */
export function Ipa({ word, ipa, className }: { word: string; ipa?: string | null; className?: string }) {
  const [value, setValue] = useState(ipa || cache.get(word) || "");
  useEffect(() => {
    if (ipa || value) return;
    let live = true;
    fetch(`/api/pronounce?w=${encodeURIComponent(word)}`)
      .then((r) => (r.ok ? r.json() : { ipa: "" }))
      .then((j: { ipa?: string }) => {
        if (!live || !j.ipa) return;
        cache.set(word, j.ipa);
        setValue(j.ipa);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [word, ipa, value]);
  if (!value) return null;
  return <span className={cx("font-[Arial,'Segoe_UI',sans-serif] tracking-normal text-muted", className)} lang="en-fonipa">{value}</span>;
}

/** Speaker button + IPA, for compact word rows. */
export function Pronounce({ word, ipa, size = "md" }: { word: string; ipa?: string | null; size?: "sm" | "md" }) {
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          sayAloud(word);
        }}
        className={cx("grid shrink-0 place-items-center rounded-full bg-paper-2 text-ink transition hover:bg-line", size === "sm" ? "h-7 w-7" : "h-8 w-8")}
        aria-label={`Pronounce ${word}`}
      >
        <Volume2 size={size === "sm" ? 13 : 14} />
      </button>
      <Ipa word={word} ipa={ipa} className={size === "sm" ? "text-[12.5px]" : "text-[13.5px]"} />
    </span>
  );
}
