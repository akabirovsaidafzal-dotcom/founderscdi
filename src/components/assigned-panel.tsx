import Link from "next/link";
import { CalendarClock, CheckCircle2, ClipboardList, Lock, Play } from "lucide-react";
import type { studentAssignments } from "@/lib/student";
import { fmtDateTime } from "@/lib/dates";
import { scopeLabel } from "@/lib/tests/engine";
import type { AttemptScope } from "@/lib/db/schema";
import { Badge, SkillIcon, buttonClass, cx } from "./ui";

type A = Awaited<ReturnType<typeof studentAssignments>>[number];

const scopeParam = (s: AttemptScope) => (s.kind === "full" ? "full" : s.kind === "part" ? `part:${s.part}` : s.kind === "task" ? `task:${s.task}` : "full");

/** Work a teacher or admin assigned — shown on the dashboard and at the top of Tests. */
export function AssignedPanel({ items, compact }: { items: A[]; compact?: boolean }) {
  const active = items.filter((a) => a.status !== "submitted" && a.status !== "reviewed");
  const done = items.filter((a) => a.status === "submitted" || a.status === "reviewed").slice(-3);
  const list = compact ? active.slice(0, 4) : [...active, ...done];
  if (!list.length) return null;
  return (
    <section className="rise overflow-hidden rounded-[22px] border border-red/15 bg-gradient-to-br from-card via-card to-red-50/60 shadow-soft">
      <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-5">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-red text-white shadow-[0_8px_18px_-8px_rgb(237_21_21/0.8)]">
            <ClipboardList size={17} />
          </span>
          <div>
            <h2 className="font-display text-[17px] font-extrabold leading-tight">Assigned to you</h2>
            <p className="text-[12.5px] text-muted">{active.length ? `${active.length} waiting · from your teacher` : "All done — nice work"}</p>
          </div>
        </div>
        {compact ? (
          <Link href="/student/tests" className="text-[13px] font-semibold text-ink hover:text-red">
            All →
          </Link>
        ) : null}
      </div>
      <ul className="grid gap-2 p-3 sm:grid-cols-2">
        {list.map((a) => {
          const finished = a.status === "submitted" || a.status === "reviewed";
          const first = a.sections.find((s) => !s.attempt || s.attempt.status === "in_progress") ?? a.sections[0];
          const isMock = a.kind === "exam_mock";
          const href = isMock ? "/student/mocks" : finished && first?.attempt ? `/student/history/${first.attempt.id}` : `/student/tests/${first.testId}/start?scope=${scopeParam(first.scope)}&assignment=${a.id}`;
          return (
            <li key={a.id}>
              <Link
                href={href}
                className={cx(
                  "group flex h-full items-center gap-3 rounded-2xl border bg-card px-4 py-3.5 transition duration-200 hover:-translate-y-0.5 hover:shadow-card",
                  a.overdue ? "border-red/30" : finished ? "border-green/25" : "border-line",
                )}
              >
                <span className={cx("grid h-10 w-10 shrink-0 place-items-center rounded-xl", isMock ? "bg-ink text-white" : first.skill === "listening" ? "bg-blue-50 text-listening" : first.skill === "reading" ? "bg-green-50 text-reading" : "bg-[#fbeee7] text-writing")}>
                  {isMock ? <Lock size={17} /> : <SkillIcon skill={first.skill} className="h-[18px] w-[18px]" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-bold">{a.title}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12px] text-muted">
                    {isMock ? `${a.sections.length} sections · exam conditions` : `${first.title} · ${scopeLabel({ skill: first.skill }, first.scope)}`}
                    {a.scheduledAt || a.dueAt ? (
                      <span className="inline-flex items-center gap-1">
                        <CalendarClock size={12} /> {fmtDateTime(a.dueAt ?? a.scheduledAt)}
                      </span>
                    ) : null}
                  </span>
                </span>
                {finished ? (
                  <Badge tone="green">
                    <CheckCircle2 size={12} /> Done
                  </Badge>
                ) : a.overdue ? (
                  <Badge tone="red">Missed</Badge>
                ) : isMock && !a.open ? (
                  <Badge tone="dark">Opens soon</Badge>
                ) : (
                  <span className={buttonClass("primary", "sm", "pointer-events-none")}>
                    <Play size={12} fill="currentColor" /> {a.status === "started" ? "Continue" : "Start"}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
