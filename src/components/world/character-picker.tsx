"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { saveAvatar } from "@/app/student/world/actions";
import { CHARACTERS, CHARACTER_IDS, type CharacterId } from "./avatar";
import { cx } from "@/components/ui";

/** Two Founders characters — pick one, confirm, change it any time. */
export function CharacterPicker({ initial }: { initial: CharacterId | null }) {
  const router = useRouter();
  const [choice, setChoice] = useState<CharacterId | null>(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const confirm = () => {
    if (!choice) return;
    start(async () => {
      setError(null);
      const r = await saveAvatar(choice);
      if (!r.ok) {
        setError(r.error);
        return;
      }
      router.push("/student/world");
      router.refresh();
    });
  };
  const label = pending ? "Saving…" : !choice ? "Pick a character" : choice === initial ? "Selected" : `Choose the ${CHARACTERS[choice].name.toLowerCase()}`;

  return (
    <div className="mx-auto max-w-[640px]">
      <div className="grid grid-cols-2 gap-3 sm:gap-5" role="radiogroup" aria-label="Choose your character">
        {CHARACTER_IDS.map((id) => {
          const active = choice === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setChoice(id)}
              className={cx(
                "group relative flex flex-col items-center overflow-hidden rounded-[24px] border-2 bg-[linear-gradient(180deg,#EEF6FB_0%,#FFFFFF_75%)] px-2 pb-4 pt-6 transition duration-200",
                active ? "border-red shadow-[0_18px_40px_-22px_rgba(237,21,21,0.75)]" : "border-line hover:-translate-y-0.5 hover:border-ink/25",
              )}
            >
              <span className={cx("absolute right-3 top-3 grid h-7 w-7 place-items-center rounded-full border-2 transition", active ? "border-red bg-red text-white" : "border-line bg-white text-transparent")}>
                <Check size={15} strokeWidth={3} />
              </span>
              {initial === id ? <span className="absolute left-3 top-3 rounded-full bg-paper-2 px-2 py-0.5 text-[11px] font-semibold text-muted">Current</span> : null}
              <span className="relative h-[200px] sm:h-[270px]">
                <span className="pointer-events-none absolute -bottom-1 left-1/2 h-4 w-24 -translate-x-1/2 rounded-[50%] bg-ink/15 blur-[3px]" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={CHARACTERS[id].full} alt={`${CHARACTERS[id].name} character`} width={87} height={270} draggable={false} className={cx("relative h-full w-auto select-none object-contain transition duration-300", active ? "scale-[1.03]" : "opacity-90 group-hover:opacity-100")} />
              </span>
              <span className={cx("mt-3 font-display text-[17px] font-extrabold", active ? "text-red" : "text-ink")}>{CHARACTERS[id].name}</span>
            </button>
          );
        })}
      </div>

      {error ? <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-[13px] text-red-600">{error}</p> : null}
      <div className="mt-5 flex flex-col items-center gap-2">
        <button type="button" disabled={!choice || pending || choice === initial} onClick={confirm} className="flex h-11 w-full max-w-[320px] items-center justify-center gap-2 rounded-xl bg-red text-[14px] font-bold text-white transition hover:bg-red-600 disabled:opacity-50">
          <Check size={16} /> {label}
        </button>
        <Link href="/student/world" className="text-[12.5px] font-semibold text-muted hover:text-ink">
          {initial ? "Back to the map" : "Not now"}
        </Link>
        <p className="text-center text-[12px] text-muted">You can switch any time — your progress stays the same.</p>
      </div>
    </div>
  );
}
