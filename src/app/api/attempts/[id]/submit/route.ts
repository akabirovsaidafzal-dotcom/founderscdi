import { NextResponse } from "next/server";
import { apiUser } from "@/lib/auth";
import { AttemptError, submitAttempt } from "@/lib/attempts";

export async function POST(req: Request, ctx: RouteContext<"/api/attempts/[id]/submit">) {
  const u = await apiUser(["student"]);
  if (!u) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    const a = await submitAttempt(id, u.id, {
      answers: body.answers as Record<string, string> | undefined,
      annotations: Array.isArray(body.annotations) ? body.annotations : undefined,
      auto: body.auto === true,
      forfeit: body.forfeit === true,
    });
    return NextResponse.json({ id: a.id, status: a.status, band: a.band });
  } catch (e) {
    if (e instanceof AttemptError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }
}
