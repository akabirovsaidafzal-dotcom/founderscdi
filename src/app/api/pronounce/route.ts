import { NextResponse } from "next/server";
import { apiUser } from "@/lib/auth";
import { lookupPron } from "@/lib/pronounce";

/** IPA for a word or short phrase. Signed-in users only, so it can't be used as an open proxy. */
export async function GET(req: Request) {
  if (!(await apiUser())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const w = new URL(req.url).searchParams.get("w")?.slice(0, 60) ?? "";
  if (!/^[a-zA-Z' -]{1,60}$/.test(w)) return NextResponse.json({ ipa: "" });
  const p = await lookupPron(w);
  return NextResponse.json({ ipa: p.ipa }, { headers: { "cache-control": "private, max-age=86400" } });
}
