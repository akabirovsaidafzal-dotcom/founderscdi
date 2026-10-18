import { NextResponse } from "next/server";
import { apiUser } from "@/lib/auth";
import { AttemptError, saveProgress } from "@/lib/attempts";

/** Autosave: answers, highlights/notes, review flags, focus-loss violations. */
export async function PATCH(req: Request, ctx: RouteContext<"/api/attempts/[id]">) {
  const u = await apiUser(["student"]);
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    const r = await saveProgress(id, u.id, {
      answers: body.answers as Record<string, string>,
      annotations: Array.isArray(body.annotations) ? body.annotations.slice(0, 500) : undefined,
      flags: Array.isArray(body.flags) ? (body.flags as string[]).slice(0, 80) : undefined,
      violation: body.violation === true,
    });
    return NextResponse.json(r);
  } catch (e) {
    if (e instanceof AttemptError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }
}
