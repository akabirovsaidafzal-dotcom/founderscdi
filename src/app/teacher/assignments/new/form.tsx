"use client";

import { useMemo, useState } from "react";
import { Lock, Search } from "lucide-react";
import { Button, Card, CardHeader, Field, Input, Select, Textarea, cx } from "@/components/ui";
import { createAssignment } from "../actions";

type T = { id: string; title: string; skill: string; number: number; visibility: string };
type S = { id: string; name: string; publicId: string; group: string | null };

export function AssignmentForm({ tests, students, preselect, initialKind, template }: { tests: T[]; students: S[]; preselect: string[]; initialKind: "practice" | "exam_mock"; template: { title: string; items: { testId: string }[]; note: string | null } | null }) {
  const [kind, setKind] = useState(initialKind);
  const [target, setTarget] = useState<"students" | "group" | "all">(preselect.length ? "students" : "students");
  const [picked, setPicked] = useState<Set<string>>(new Set(preselect));
  const [q, setQ] = useState("");
  const [testId, setTestId] = useState(template?.items[0]?.testId ?? tests.find((t) => t.skill === "reading")?.id ?? "");
  const groups = useMemo(() => [...new Set(students.map((s) => s.group).filter(Boolean))] as string[], [students]);
  const test = tests.find((t) => t.id === testId);
  const scopes = test ? (test.skill === "reading" ? ["full", "part:1", "part:2", "part:3"] : test.skill === "listening" ? ["full", "part:1", "part:2", "part:3", "part:4"] : ["full", "task:1", "task:2"]) : ["full"];
  const label = (s: string) => (s === "full" ? "Full test" : s.startsWith("part") ? `${test?.skill === "reading" ? "Passage" : "Part"} ${s.split(":")[1]}` : `Task ${s.split(":")[1]}`);
  const bySkill = (sk: string) => tests.filter((t) => t.skill === sk);
  const filtered = students.filter((s) => !q || `${s.name} ${s.publicId} ${s.group ?? ""}`.toLowerCase().includes(q.toLowerCase()));
  const tmpl = (sk: string) => template?.items.find((i) => tests.find((t) => t.id === i.testId)?.skill === sk)?.testId ?? "";

  return (
    <form action={createAssignment} className="grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="target" value={target} />
      <div className="space-y-5">
        <Card className="p-5">
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["practice", "Practice assignment", "Any test, passage, part or task. Students can also practise it freely."],
                ["exam_mock", "Exam mock (restricted)", "Full Listening → Reading → Writing, opens only on the scheduled day."],
              ] as const
            ).map(([k, t, d]) => (
              <button key={k} type="button" onClick={() => setKind(k)} className={cx("rounded-2xl border p-4 text-left transition", kind === k ? "border-ink bg-ink text-white" : "border-line hover:border-line-2")}>
                <div className="flex items-center gap-2 text-[14px] font-bold">
                  {k === "exam_mock" ? <Lock size={14} /> : null}
                  {t}
                </div>
                <div className={cx("mt-1 text-[12.5px]", kind === k ? "text-white/70" : "text-muted")}>{d}</div>
              </button>
            ))}
          </div>
        </Card>

        <Card>
          <CardHeader title={kind === "exam_mock" ? "Mock sections" : "Test"} />
          <div className="grid gap-4 p-5">
            {kind === "exam_mock" ? (
              (["listening", "reading", "writing"] as const).map((sk) => (
                <Field key={sk} label={<span className="capitalize">{sk}</span>}>
                  <Select name={`mock_${sk}`} defaultValue={tmpl(sk) || bySkill(sk).find((t) => t.visibility === "mock_only")?.id || bySkill(sk).at(-1)?.id}>
                    <option value="">— skip this section —</option>
                    {bySkill(sk).map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                        {t.visibility === "mock_only" ? " (mock-only)" : ""}
                      </option>
                    ))}
                  </Select>
                </Field>
              ))
            ) : (
              <>
                <Field label="Test">
                  <Select name="testId" value={testId} onChange={(e) => setTestId(e.target.value)}>
                    {["listening", "reading", "writing"].map((sk) => (
                      <optgroup key={sk} label={sk[0].toUpperCase() + sk.slice(1)}>
                        {bySkill(sk).map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.title}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </Select>
                </Field>
                <div>
                  <div className="mb-1.5 text-[13px] font-semibold text-ink-2">Part</div>
                  <div className="flex flex-wrap gap-2">
                    {scopes.map((s, i) => (
                      <label key={s} className="cursor-pointer">
                        <input type="radio" name="scope" value={s} defaultChecked={i === 0} className="peer sr-only" />
                        <span className="inline-flex h-9 items-center rounded-xl border border-line px-3 text-[13px] font-semibold peer-checked:border-ink peer-checked:bg-ink peer-checked:text-white">{label(s)}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </>
            )}
            <Field label="Title (optional)">
              <Input name="title" defaultValue={template?.title} placeholder={kind === "exam_mock" ? "CDI Exam Mock — Week 8" : "Homework: Passage 2"} />
            </Field>
            <Field label="Note to students (optional)">
              <Textarea name="note" defaultValue={template?.note ?? ""} placeholder="Focus on NOT GIVEN this time." />
            </Field>
          </div>
        </Card>

        <Card>
          <CardHeader title="Schedule" />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label={kind === "exam_mock" ? "Exam date & time (shown on calendar)" : "Show on calendar (optional)"}>
              <Input type="datetime-local" name="scheduledAt" required={kind === "exam_mock"} />
            </Field>
            <Field label="Opens at" hint="Defaults to the exam time">
              <Input type="datetime-local" name="opensAt" />
            </Field>
            <Field label="Deadline / closes at">
              <Input type="datetime-local" name="dueAt" />
            </Field>
            <Field label="Duration override (minutes)" hint="Leave empty for official timing">
              <Input type="number" name="duration" min={5} max={240} />
            </Field>
            <Field label="Repeat weekly" hint="Creates a reusable weekly schedule">
              <Select name="repeatWeeks" defaultValue="1">
                {[1, 2, 3, 4, 6, 8, 12].map((n) => (
                  <option key={n} value={n}>
                    {n === 1 ? "Once" : `${n} weeks`}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </Card>
      </div>

      <Card className="h-fit">
        <CardHeader title="Who" subtitle={`${target === "students" ? picked.size : target === "all" ? students.length : "group"} selected`} />
        <div className="p-5">
          <div className="mb-4 grid grid-cols-3 gap-1 rounded-xl border border-line p-1 text-[13px] font-semibold">
            {(
              [
                ["students", "Students"],
                ["group", "Group"],
                ["all", "All my students"],
              ] as const
            ).map(([k, l]) => (
              <button key={k} type="button" onClick={() => setTarget(k)} className={cx("h-9 rounded-lg", target === k ? "bg-ink text-white" : "text-muted hover:text-ink")}>
                {l}
              </button>
            ))}
          </div>
          {target === "students" ? (
            <>
              <div className="relative mb-2">
                <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search students" className="h-10 w-full rounded-xl border border-line pl-9 pr-3 text-[13.5px] outline-none focus:border-ink" />
              </div>
              <div className="thin-scroll max-h-[420px] space-y-1 overflow-y-auto">
                {filtered.map((s) => (
                  <label key={s.id} className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 hover:bg-paper">
                    <input
                      type="checkbox"
                      name="studentIds"
                      value={s.id}
                      checked={picked.has(s.id)}
                      onChange={(e) => setPicked((p) => (e.target.checked ? new Set([...p, s.id]) : new Set([...p].filter((x) => x !== s.id))))}
                      className="h-4 w-4 accent-[#ED1515]"
                    />
                    <span className="flex-1 text-[13.5px]">
                      <span className="font-semibold">{s.name}</span>
                      <span className="block text-[11.5px] text-muted">
                        {s.publicId}
                        {s.group ? ` · ${s.group}` : ""}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </>
          ) : target === "group" ? (
            <Field label="Group">
              <Select name="group">
                {groups.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </Select>
            </Field>
          ) : (
            <p className="text-[13.5px] text-muted">All {students.length} students you can see will receive it.</p>
          )}
          <Button className="mt-5 w-full" size="lg">
            {kind === "exam_mock" ? "Schedule exam mock" : "Assign"}
          </Button>
        </div>
      </Card>
    </form>
  );
}
