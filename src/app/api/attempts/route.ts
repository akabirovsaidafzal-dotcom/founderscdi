import { NextResponse } from "next/server";
import { z } from "zod";
import { apiUser } from "@/lib/auth";
import { AttemptError, startAttempt } from "@/lib/attempts";

const Body = z.object({
  testId: z.string(),
  scope: z.union([
    z.object({ kind: z.literal("full") }),
    z.object({ kind: z.literal("part"), part: z.number().int().positive() }),
    z.object({ kind: z.literal("task"), task: z.number().int().positive() }),
    z.object({ kind: z.literal("questions"), questionIds: z.array(z.string()).min(1).max(40), label: z.string().optional() }),
  ]),
  assignmentId: z.string().nullish(),
});

export async function POST(req: Request) {
  const u = await apiUser(["student"]);
  if (!u) return NextResponse.json({ error: "Please sign in as a student." }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  try {
    const a = await startAttempt(u.id, parsed.data);
    return NextResponse.json({ id: a.id, deadlineAt: a.deadlineAt });
  } catch (e) {
    if (e instanceof AttemptError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error(e);
    return NextResponse.json({ error: "Could not start the test." }, { status: 500 });
  }
}
