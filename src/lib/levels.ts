export const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;

/** Words for the AI prompt describing the chosen levels. */
export function describeLevels(value: string) {
  const picked = value === "mixed" || !value ? [] : value.split(",").filter((x) => (LEVELS as readonly string[]).includes(x));
  if (!picked.length) return "a natural mix of levels for the topic: a few everyday words (A2–B1), most B2–C1, a few C2";
  if (picked.length === 1) return `mostly ${picked[0]}`;
  return `spread evenly across ${picked.join(", ")} (about the same number at each level)`;
}
