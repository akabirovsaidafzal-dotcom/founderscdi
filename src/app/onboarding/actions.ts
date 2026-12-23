"use server";

import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { generatePlan, type Questionnaire } from "@/lib/plan";
import { notify, audit } from "@/lib/audit";

const Q = z.object({
  targetBand: z.number().min(4).max(9),
  examDate: z.string().nullable(),
  goal: z.enum(["university", "work", "immigration", "personal"]),
  previousIelts: z.object({ listening: z.number(), reading: z.number(), writing: z.number() }).nullable(),
  selfLevel: z.enum(["beginner", "intermediate", "upper", "advanced"]),
  struggles: z.array(z.string()).max(20),
  dailyMinutes: z.number().min(10).max(240),
  days: z.array(z.number().min(0).max(6)).min(1),
  focus: z.enum(["balanced", "listening", "reading", "writing"]),
  weakTypes: z.object({ reading: z.array(z.string()).max(20).optional(), listening: z.array(z.string()).max(20).optional() }).optional(),
  writingFocus: z.array(z.string()).max(10).optional(),
  age: z.number().int().min(8).max(90).optional(),
  goals: z.array(z.enum(["university", "work", "immigration", "personal", "scholarship", "school"])).max(6).optional(),
  focusSkills: z.array(z.enum(["listening", "reading", "writing"])).max(3).optional(),
  studyTimes: z.array(z.enum(["morning", "afternoon", "evening", "night"])).max(4).optional(),
  track: z.enum(["ielts", "general", "school"]).optional(),
  weeks: z.number().int().min(1).max(52).nullable().optional(),
  placement: z.object({ reading: z.number(), listening: z.number(), writing: z.number(), vocabulary: z.number() }).partial().optional(),
  weakest: z.enum(["vocabulary", "reading", "listening", "writing", "typing", "library"]).nullable().optional(),
  weakAreas: z.array(z.enum(["vocabulary", "reading", "listening", "writing", "typing", "library"])).max(6).optional(),
});

export async function buildPlan(input: Questionnaire) {
  const u = await requireUser(["student"]);
  const q = Q.parse(input);
  await generatePlan(u.id, q, u.id);
  await notify(u.id, {
    kind: "plan",
    title: "Your personal plan is ready",
    body: `Target ${q.targetBand.toFixed(1)} · ${q.dailyMinutes} min a day. Complete tasks to earn IELTSPoints.`,
    link: "/student/plan",
  });
  if (u.teacherId)
    await notify(u.teacherId, { kind: "plan", title: `${u.fullName} created a study plan`, body: `Target band ${q.targetBand.toFixed(1)}`, link: `/teacher/students/${u.id}` });
  await audit(u.id, "plan.generate", "user", u.id, { target: q.targetBand });
  return { ok: true as const };
}
