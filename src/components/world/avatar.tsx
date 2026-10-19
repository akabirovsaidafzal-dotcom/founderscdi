/* eslint-disable @next/next/no-img-element */
import { cx } from "@/components/ui";

/*
 * The student's Founders character — exactly two designs, a boy and a girl.
 * Saved in users.meta.avatar as { character: "boy" | "girl" }. Older saved values (the former
 * 12-category builder) are treated as "not chosen yet", so nothing breaks and the student is
 * simply asked to pick one.
 */

export type CharacterId = "boy" | "girl";

export const CHARACTERS: Record<CharacterId, { name: string; full: string; head: string; ratio: number }> = {
  boy: { name: "Boy", full: "/world/avatar-boy.webp", head: "/world/avatar-boy-head.webp", ratio: 291 / 900 },
  girl: { name: "Girl", full: "/world/avatar-girl.webp", head: "/world/avatar-girl-head.webp", ratio: 260 / 900 },
};
export const CHARACTER_IDS = Object.keys(CHARACTERS) as CharacterId[];

/** Shown only when the student hasn't picked a character yet. */
export const DEFAULT_CHARACTER: CharacterId = "boy";

export function normalizeCharacter(v: unknown): CharacterId | null {
  if (v === "boy" || v === "girl") return v;
  if (v && typeof v === "object" && "character" in v) {
    const c = (v as { character: unknown }).character;
    if (c === "boy" || c === "girl") return c;
  }
  return null;
}

/** Full-body character. `height` is in px; the width follows the artwork's own proportions. */
export function Character({ id, height = 160, pose = "still", flag, className }: { id: CharacterId; height?: number; pose?: "idle" | "walk" | "cheer" | "still"; flag?: string; className?: string }) {
  const c = CHARACTERS[id];
  const width = Math.round(height * c.ratio);
  return (
    <span className={cx("relative inline-block", className)} style={{ height, width }}>
      <img src={c.full} alt={`${c.name} character`} width={width} height={height} draggable={false} className={cx("block h-full w-full select-none object-contain", pose !== "still" && `char-${pose}`)} />
      {flag ? (
        <span className="absolute -right-12 top-1 rounded-md bg-red px-2 py-0.5 font-display text-[15px] font-extrabold text-white shadow-md" style={{ transform: "rotate(6deg)" }}>
          {flag}
        </span>
      ) : null}
    </span>
  );
}

/** Head-and-shoulders badge for small spots (buttons, cards). */
export function CharacterBadge({ id, size = 40, className }: { id: CharacterId; size?: number; className?: string }) {
  const c = CHARACTERS[id];
  return <img src={c.head} alt={`${c.name} character`} width={size} height={size} draggable={false} className={cx("block select-none object-cover object-top", className)} style={{ width: size, height: size }} />;
}
