"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, RotateCcw, Shuffle } from "lucide-react";
import { saveAvatar } from "@/app/student/world/actions";
import { Avatar, CATEGORY_NAMES, DEFAULT_AVATAR, HAIR_COLORS, OPTION_NAMES, OUTFIT_COLORS, PRESETS, SKIN, normalizeAvatar, randomAvatar, type AvatarConfig } from "./avatar";
import { cx } from "@/components/ui";

const ORDER: (keyof AvatarConfig)[] = ["skin", "face", "eyes", "hair", "hairColor", "top", "outfitColor", "bottom", "shoes", "hat", "backpack", "accessory"];
const SWATCH: Partial<Record<keyof AvatarConfig, string[]>> = { skin: SKIN, hairColor: HAIR_COLORS, outfitColor: OUTFIT_COLORS };
const OPTIONAL = new Set<keyof AvatarConfig>(["hat", "backpack", "accessory"]);

/** Character creator: presets, 12 categories × 10 options, randomize, reset, save or skip. */
export function AvatarStudio({ initial, firstTime }: { initial: AvatarConfig | null; firstTime: boolean }) {
  const router = useRouter();
  const [cfg, setCfg] = useState<AvatarConfig>(initial ?? DEFAULT_AVATAR);
  const [cat, setCat] = useState<keyof AvatarConfig>("hair");
  const [pending, start] = useTransition();
  const set = (k: keyof AvatarConfig, v: number) => setCfg((c) => ({ ...c, [k]: v }));
  const save = (c: AvatarConfig) =>
    start(async () => {
      await saveAvatar(normalizeAvatar(c));
      router.push("/student/world");
    });

  return (
    <div className="grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
      {/* live preview */}
      <div className="lg:sticky lg:top-20 lg:self-start">
        <div className="relative overflow-hidden rounded-[24px] border border-line bg-[linear-gradient(180deg,#EAF6FB,#F7F1E3)] p-6">
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/60" />
          <div className="relative mx-auto w-fit">
            <Avatar config={cfg} size={190} pose="idle" />
          </div>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <button type="button" onClick={() => setCfg(randomAvatar())} className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-line bg-card text-[13px] font-semibold transition hover:border-ink/30">
            <Shuffle size={14} /> Random
          </button>
          <button type="button" onClick={() => setCfg(initial ?? DEFAULT_AVATAR)} className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-line bg-card text-[13px] font-semibold transition hover:border-ink/30">
            <RotateCcw size={14} /> Reset
          </button>
          <button type="button" disabled={pending} onClick={() => save(cfg)} className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-red text-[13px] font-bold text-white transition hover:bg-red-600 disabled:opacity-60">
            <Check size={15} /> {pending ? "Saving" : "Save"}
          </button>
        </div>
        {firstTime ? (
          <button type="button" disabled={pending} onClick={() => save(DEFAULT_AVATAR)} className="mt-2 w-full text-center text-[12.5px] font-semibold text-muted hover:text-ink">
            Skip — use the default character
          </button>
        ) : (
          <Link href="/student/world" className="mt-2 block text-center text-[12.5px] font-semibold text-muted hover:text-ink">
            Cancel
          </Link>
        )}
      </div>

      <div className="min-w-0">
        <div className="text-[12px] font-semibold uppercase tracking-wider text-muted">Quick start</div>
        <div className="thin-scroll mt-2 flex gap-2 overflow-x-auto pb-1">
          {PRESETS.map((p) => (
            <button key={p.name} type="button" onClick={() => setCfg(p.config)} className="flex shrink-0 flex-col items-center rounded-2xl border border-line bg-card px-2 pb-2 pt-1 transition hover:-translate-y-0.5 hover:border-ink/30">
              <Avatar config={p.config} size={62} pose="still" />
              <span className="text-[12px] font-semibold">{p.name}</span>
            </button>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap gap-1.5" role="tablist" aria-label="Customise">
          {ORDER.map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={cat === k}
              onClick={() => setCat(k)}
              className={cx("h-9 rounded-xl px-3 text-[13px] font-semibold transition", cat === k ? "bg-ink text-white" : "bg-card text-muted ring-1 ring-line hover:text-ink")}
            >
              {CATEGORY_NAMES[k]}
            </button>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-6">
          {OPTIONAL.has(cat) ? (
            <OptionTile active={cfg[cat] === -1} onClick={() => set(cat, -1)} label="None">
              <Avatar config={{ ...cfg, [cat]: -1 }} size={58} pose="still" />
            </OptionTile>
          ) : null}
          {Array.from({ length: 10 }, (_, i) =>
            SWATCH[cat] ? (
              <OptionTile key={i} active={cfg[cat] === i} onClick={() => set(cat, i)} label={`${CATEGORY_NAMES[cat]} ${i + 1}`}>
                <span className="block h-12 w-12 rounded-full border-4 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.08)]" style={{ background: SWATCH[cat]![i] }} />
              </OptionTile>
            ) : (
              <OptionTile key={i} active={cfg[cat] === i} onClick={() => set(cat, i)} label={OPTION_NAMES[cat]?.[i] ?? String(i + 1)}>
                <Avatar config={{ ...cfg, [cat]: i }} size={58} pose="still" />
              </OptionTile>
            ),
          )}
        </div>
        <p className="mt-4 text-[12px] text-muted">Every style and colour is available to everyone. You can change your character any time — your progress stays the same.</p>
      </div>
    </div>
  );
}

function OptionTile({ active, onClick, label, children }: { active: boolean; onClick: () => void; label: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        "flex flex-col items-center justify-center gap-1 rounded-2xl border-2 bg-card px-1 py-2 transition duration-150 hover:-translate-y-0.5",
        active ? "border-red shadow-[0_8px_20px_-12px_rgba(237,21,21,0.7)]" : "border-transparent ring-1 ring-line",
      )}
    >
      {children}
      <span className="w-full truncate text-center text-[11.5px] font-semibold text-ink-2">{label}</span>
    </button>
  );
}
