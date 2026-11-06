import { and, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import type { SessionUser } from "./auth";
import { addDays, isoDay } from "./dates";
import type { NavItem } from "@/components/shell";

export const TEACHER_NAV: NavItem[] = [
  { href: "/teacher", label: "Overview", icon: "LayoutDashboard" },
  { href: "/teacher/students", label: "My students", icon: "Users" },
  { href: "/teacher/assignments", label: "Assignments & mocks", icon: "ClipboardList" },
  { href: "/teacher/writing", label: "Writing reviews", icon: "PenLine" },
  { href: "/teacher/reports", label: "Reports", icon: "BarChart3" },
  { href: "/teacher/account", label: "Account", icon: "UserRound" },
];

export const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "Overview", icon: "LayoutDashboard" },
  { href: "/admin/students", label: "Students", icon: "Users", section: "People" },
  { href: "/admin/teachers", label: "Teachers & staff", icon: "UserRound", section: "People" },
  { href: "/teacher/assignments", label: "Assignments & mocks", icon: "ClipboardList", section: "Teaching" },
  { href: "/teacher/writing", label: "Writing reviews", icon: "PenLine", section: "Teaching" },
  { href: "/teacher/reports", label: "Reports", icon: "BarChart3", section: "Teaching" },
  { href: "/admin/tests", label: "Test bank", icon: "Layers", section: "Content" },
  { href: "/admin/cambridge", label: "Cambridge tests", icon: "BookOpenCheck", section: "Content" },
  { href: "/admin/content", label: "Library", icon: "Library", section: "Content" },
  { href: "/admin/convert", label: "File converter", icon: "FileCog", section: "Content" },
  { href: "/admin/news", label: "News", icon: "Newspaper", section: "Content" },
  { href: "/admin/vocabulary", label: "Vocabulary & typing", icon: "BookA", section: "Content" },
  { href: "/admin/sessions", label: "Sunday mocks", icon: "Armchair", section: "Operations" },
  { href: "/admin/rewards", label: "IELTSPoints & rewards", icon: "Gift", section: "Operations" },
  { href: "/admin/settings", label: "Settings", icon: "Settings", section: "System" },
  { href: "/admin/audit", label: "Audit log", icon: "ScrollText", section: "System" },
  { href: "/admin/account", label: "Account", icon: "Settings", section: "System" },
];

export const CONTENT_NAV: NavItem[] = [
  { href: "/admin/tests", label: "Test bank", icon: "Layers" },
  { href: "/admin/cambridge", label: "Cambridge tests", icon: "BookOpenCheck" },
  { href: "/admin/content", label: "Library", icon: "Library" },
  { href: "/admin/convert", label: "File converter", icon: "FileCog" },
  { href: "/admin/news", label: "News", icon: "Newspaper" },
  { href: "/admin/vocabulary", label: "Vocabulary & typing", icon: "BookA" },
  { href: "/admin/account", label: "Account", icon: "UserRound" },
];

export const navFor = (u: SessionUser) => (u.role === "admin" ? ADMIN_NAV : u.role === "content_manager" ? CONTENT_NAV : TEACHER_NAV);
export const roleLabel = (u: SessionUser) => (u.role === "admin" ? "Admin console" : u.role === "content_manager" ? "Creator studio" : "Teacher portal");

export type StudentRow = {
  id: string;
  publicId: string;
  fullName: string;
  phone: string | null;
  groupName: string | null;
  teacherId: string | null;
  teacherName: string | null;
  isFounders: boolean;
  status: string;
  lastActiveAt: Date | null;
  createdAt: Date;
  targetBand: number | null;
  bands: Record<"listening" | "reading" | "writing", number | null>;
  trend: Record<"listening" | "reading" | "writing", number | null>;
  attempts: number;
  planDone: number;
  planDue: number;
  overdue: number;
  pendingWriting: number;
  flags: string[];
};

/** Students visible to the viewer, with the numbers every staff table needs (few grouped queries, no N+1). */
export async function studentsFor(viewer: SessionUser, opts: { q?: string; teacherId?: string; ids?: string[] } = {}): Promise<StudentRow[]> {
  const db = await getDb();
  const scope =
    viewer.role === "teacher" && viewer.meta?.allStudents !== true ? eq(schema.users.teacherId, viewer.id) : opts.teacherId ? eq(schema.users.teacherId, opts.teacherId) : undefined;
  const q = opts.q?.trim().toLowerCase();
  const rows = await db
    .select()
    .from(schema.users)
    .where(
      and(
        eq(schema.users.role, "student"),
        scope,
        opts.ids ? inArray(schema.users.id, opts.ids.length ? opts.ids : ["-"]) : undefined,
        q
          ? or(
              sql`${schema.users.fullNameKey} like ${"%" + q + "%"}`,
              sql`lower(${schema.users.publicId}) like ${"%" + q + "%"}`,
              sql`lower(coalesce(${schema.users.groupName}, '')) like ${"%" + q + "%"}`,
              sql`coalesce(${schema.users.phone}, '') like ${"%" + q + "%"}`,
            )
          : undefined,
      ),
    )
    .orderBy(schema.users.fullName);
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const teachers = await db.select({ id: schema.users.id, name: schema.users.fullName }).from(schema.users).where(eq(schema.users.role, "teacher"));

  const att = await db
    .select({ studentId: schema.attempts.studentId, skill: schema.attempts.skill, band: schema.attempts.band, at: schema.attempts.submittedAt, mode: schema.attempts.mode })
    .from(schema.attempts)
    .where(and(inArray(schema.attempts.studentId, ids), inArray(schema.attempts.status, ["submitted", "auto_submitted"])))
    .orderBy(desc(schema.attempts.submittedAt));
  const today = isoDay();
  const tasks = await db
    .select({
      studentId: schema.planTasks.studentId,
      done: sql<number>`count(*) filter (where ${schema.planTasks.status} = 'done')::int`,
      due: sql<number>`count(*) filter (where ${schema.planTasks.dueDate} <= ${today})::int`,
      overdue: sql<number>`count(*) filter (where ${schema.planTasks.dueDate} < ${today} and ${schema.planTasks.status} = 'todo')::int`,
    })
    .from(schema.planTasks)
    .innerJoin(schema.plans, and(eq(schema.plans.id, schema.planTasks.planId), eq(schema.plans.status, "active")))
    .where(inArray(schema.planTasks.studentId, ids))
    .groupBy(schema.planTasks.studentId);
  const pendingW = await pendingWritingAttempts(ids);

  return rows.map((r) => {
    const mine = att.filter((a) => a.studentId === r.id && a.mode !== "drill");
    const bands = { listening: null, reading: null, writing: null } as StudentRow["bands"];
    const trend = { listening: null, reading: null, writing: null } as StudentRow["trend"];
    for (const s of ["listening", "reading", "writing"] as const) {
      const xs = mine.filter((a) => a.skill === s && a.band !== null).map((a) => Number(a.band));
      if (xs.length) bands[s] = Math.round((xs.slice(0, 3).reduce((a, b) => a + b, 0) / Math.min(3, xs.length)) * 2) / 2;
      if (xs.length >= 4) trend[s] = xs.slice(0, 2).reduce((a, b) => a + b, 0) / 2 - xs.slice(2, 4).reduce((a, b) => a + b, 0) / 2;
    }
    const t = tasks.find((x) => x.studentId === r.id);
    const flags: string[] = [];
    if (!r.lastActiveAt || new Date(r.lastActiveAt) < new Date(`${addDays(today, -7)}T00:00:00Z`)) flags.push("inactive");
    if (Object.values(trend).some((v) => v !== null && v <= -0.5)) flags.push("declining");
    if ((t?.overdue ?? 0) >= 3) flags.push("overdue");
    if (r.onboarded === false) flags.push("no_plan");
    return {
      id: r.id,
      publicId: r.publicId,
      fullName: r.fullName,
      phone: r.phone,
      groupName: r.groupName,
      teacherId: r.teacherId,
      teacherName: teachers.find((x) => x.id === r.teacherId)?.name ?? null,
      isFounders: r.isFounders,
      status: r.status,
      lastActiveAt: r.lastActiveAt,
      createdAt: r.createdAt,
      targetBand: r.targetBand,
      bands,
      trend,
      attempts: mine.length,
      planDone: Number(t?.done ?? 0),
      planDue: Number(t?.due ?? 0),
      overdue: Number(t?.overdue ?? 0),
      pendingWriting: pendingW.filter((p) => p.studentId === r.id).length,
      flags,
    };
  });
}

/** Writing attempts that have no teacher (or official) assessment yet. */
export async function pendingWritingAttempts(studentIds: string[]) {
  if (!studentIds.length) return [];
  const db = await getDb();
  return db
    .select({ id: schema.attempts.id, studentId: schema.attempts.studentId, submittedAt: schema.attempts.submittedAt, title: schema.tests.title, scope: schema.attempts.scope })
    .from(schema.attempts)
    .innerJoin(schema.tests, eq(schema.tests.id, schema.attempts.testId))
    .leftJoin(
      schema.writingAssessments,
      and(eq(schema.writingAssessments.attemptId, schema.attempts.id), inArray(schema.writingAssessments.source, ["teacher", "official"])),
    )
    .where(
      and(
        inArray(schema.attempts.studentId, studentIds),
        eq(schema.attempts.skill, "writing"),
        inArray(schema.attempts.status, ["submitted", "auto_submitted"]),
        isNull(schema.writingAssessments.id),
      ),
    )
    .orderBy(schema.attempts.submittedAt);
}

export const FLAG_LABEL: Record<string, { label: string; tone: "red" | "amber" | "neutral" | "blue" }> = {
  inactive: { label: "Inactive 7d+", tone: "amber" },
  declining: { label: "Declining", tone: "red" },
  overdue: { label: "Overdue tasks", tone: "amber" },
  no_plan: { label: "No plan", tone: "neutral" },
};

