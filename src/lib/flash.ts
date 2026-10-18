import { cookies } from "next/headers";

/*
 * One-time messages after a server action (e.g. a generated password).
 * Kept out of the URL so secrets never land in browser history or server logs.
 */
const KEY = "fcdi_flash";

export async function setFlash(msg: { title: string; body?: string; secret?: string; tone?: "green" | "blue" | "amber" }) {
  const jar = await cookies();
  jar.set(KEY, JSON.stringify(msg), { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 });
}

export async function readFlash(): Promise<{ title: string; body?: string; secret?: string; tone?: "green" | "blue" | "amber" } | null> {
  const jar = await cookies();
  const v = jar.get(KEY)?.value;
  if (!v) return null;
  try {
    return JSON.parse(v);
  } catch {
    return null;
  }
}
