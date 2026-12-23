"use client";

import { useRef, useState, useTransition } from "react";
import { Check, Loader2, Sparkles } from "lucide-react";
import { VOCAB_ICON_NAMES, VocabIcon } from "@/components/vocab/icon";
import { inputClass, cx } from "@/components/ui";
import { suggestUnitDetails } from "./ai-actions";

/** Description + icon of a topic: type them, pick the icon from a grid, or let the AI fill both from the title. */
export function UnitDetails({ description, icon, ai }: { description: string; icon: string; ai: boolean }) {
  const [desc, setDesc] = useState(description);
  const [ic, setIc] = useState(icon || "BookOpen");
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const ref = useRef<HTMLDivElement>(null);

  const fill = () =>
    start(async () => {
      setErr(null);
      const title = String(new FormData(ref.current!.closest("form")!).get("title") ?? "");
      const r = await suggestUnitDetails(title);
      if (!r.ok) return setErr(r.error);
      setDesc(r.description);
      setIc(r.icon);
    });

  return (
    <div ref={ref} className="contents">
      <label className="block min-w-0">
        <span className="mb-1.5 flex items-center justify-between gap-2 text-[13px] font-semibold text-ink-2">
          Description
          {ai ? (
            <button type="button" onClick={fill} disabled={pending} className="inline-flex items-center gap-1 text-[12px] font-semibold text-red hover:text-red-600 disabled:opacity-60">
              {pending ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />} {pending ? "Writing…" : "Fill with AI"}
            </button>
          ) : null}
        </span>
        <input name="description" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="One line shown to students" className={inputClass} />
        {err ? <span className="mt-1 block text-[12px] font-medium text-bad">{err}</span> : null}
      </label>
      <div className="relative min-w-0">
        <span className="mb-1.5 block text-[13px] font-semibold text-ink-2">Icon</span>
        <input type="hidden" name="icon" value={ic} />
        <button type="button" onClick={() => setOpen((o) => !o)} className={cx(inputClass, "flex items-center gap-2 text-left")} aria-expanded={open}>
          <VocabIcon name={ic} className="h-4 w-4 shrink-0" />
          <span className="truncate">{ic.replace(/([a-z])([A-Z0-9])/g, "$1 $2")}</span>
        </button>
        {open ? (
          <>
            <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
            <div className="pop-enter absolute right-0 z-40 mt-1.5 grid w-[288px] grid-cols-6 gap-1 rounded-2xl border border-line bg-card p-2 shadow-pop">
              {VOCAB_ICON_NAMES.map((n) => (
                <button
                  key={n}
                  type="button"
                  title={n.replace(/([a-z])([A-Z0-9])/g, "$1 $2")}
                  aria-label={n}
                  onClick={() => {
                    setIc(n);
                    setOpen(false);
                  }}
                  className={cx("relative grid h-10 w-10 place-items-center rounded-xl transition", ic === n ? "bg-ink text-white" : "text-ink-2 hover:bg-paper-2")}
                >
                  <VocabIcon name={n} className="h-[18px] w-[18px]" />
                  {ic === n ? <Check size={10} strokeWidth={3} className="pop-in absolute right-1 top-1" /> : null}
                </button>
              ))}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
