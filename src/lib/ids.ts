import { randomBytes } from "node:crypto";

const ALPHA = "0123456789abcdefghijklmnopqrstuvwxyz";

/** Stable, sortable-enough, URL-safe ids: `att_lq3k9x2m7f0c1v`. */
export function newId(prefix: string) {
  const time = Date.now().toString(36);
  const bytes = randomBytes(8);
  let rand = "";
  for (const b of bytes) rand += ALPHA[b % 36];
  return `${prefix}_${time}${rand}`;
}

export const nameKey = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ʻʼ‘’`']/g, "")
    .replace(/\s+/g, " ")
    .trim();
