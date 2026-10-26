"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { AlertTriangle, CheckCircle2, ChevronLeft, Copy, Eye, GripVertical, ListOrdered, Plus, Rocket, Trash2 } from "lucide-react";
import type { Option, Part, Question, QuestionCategory, QuestionGroup, RenderType, TestContent } from "@/lib/tests/types";
import { CATEGORY_LABEL, countQuestions, validateContent, type Issue } from "@/lib/tests/engine";
import { Badge, Button, cx, inputClass } from "@/components/ui";
import { publishTest, saveDraft } from "../actions";
import { UploadButton } from "@/components/upload-button";

const BlobCtx = createContext(false);

type Sel = { kind: "test" } | { kind: "part"; p: number } | { kind: "group"; p: number; g: number } | { kind: "question"; p: number; g: number; q: number };

const RENDERS: { value: RenderType; label: string; categories: QuestionCategory[] }[] = [
  { value: "TFNG", label: "True / False / Not Given", categories: ["TRUE_FALSE_NOT_GIVEN"] },
  { value: "YNNG", label: "Yes / No / Not Given", categories: ["YES_NO_NOT_GIVEN"] },
  { value: "MCQ_SINGLE", label: "Multiple choice (one answer)", categories: ["MULTIPLE_CHOICE"] },
  { value: "MCQ_MULTIPLE", label: "Multiple choice (choose TWO/THREE)", categories: ["MULTIPLE_CHOICE_MULTI"] },
  { value: "MATCHING", label: "Matching (dropdown of options)", categories: ["MATCHING_HEADINGS", "MATCHING_INFORMATION", "MATCHING_FEATURES", "MATCHING_SENTENCE_ENDINGS", "MATCHING"] },
  { value: "MAP_LABELING", label: "Map / plan labelling (grid)", categories: ["MAP_LABELING"] },
  { value: "COMPLETION", label: "Gap fill (notes, form, summary, sentence, short answer)", categories: ["NOTE_COMPLETION", "FORM_COMPLETION", "SUMMARY_COMPLETION", "SENTENCE_COMPLETION", "SHORT_ANSWER", "TABLE_COMPLETION", "FLOW_CHART_COMPLETION"] },
  { value: "TABLE_COMPLETION", label: "Table completion", categories: ["TABLE_COMPLETION"] },
  { value: "FLOW_CHART", label: "Flow-chart completion", categories: ["FLOW_CHART_COMPLETION"] },
];

const INSTRUCTIONS: Partial<Record<RenderType, string>> = {
  TFNG: "Do the following statements agree with the information given in the passage?\n\n**TRUE** if the statement agrees with the information\n**FALSE** if the statement contradicts the information\n**NOT GIVEN** if there is no information on this",
  YNNG: "Do the following statements agree with the views of the writer?\n\n**YES** if the statement agrees with the views of the writer\n**NO** if the statement contradicts the views of the writer\n**NOT GIVEN** if it is impossible to say what the writer thinks about this",
  MCQ_SINGLE: "Choose the correct letter, **A, B, C or D**.",
  MCQ_MULTIPLE: "Choose **TWO** letters, **A–E**.",
  MATCHING: "Choose the correct letter, **A–F**.",
  MAP_LABELING: "Label the map below. Write the correct letter, **A–H**.",
  COMPLETION: "Complete the notes below.\nWrite **NO MORE THAN TWO WORDS** for each answer.",
  TABLE_COMPLETION: "Complete the table below.\nWrite **ONE WORD AND/OR A NUMBER** for each answer.",
  FLOW_CHART: "Complete the flow-chart below.\nWrite **NO MORE THAN TWO WORDS** for each answer.",
};

const uid = (p: string) => `${p}${Math.random().toString(36).slice(2, 8)}`;

export function Builder(p: { testId: string; initial: TestContent; status: string; visibility: string; hasDraft: boolean; versions: { id: string; version: number; createdAt: string; notes: string | null }[]; attempts: number; blob: boolean }) {
  const [c, setC] = useState<TestContent>(p.initial);
  const [sel, setSel] = useState<Sel>({ kind: "test" });
  const [saved, setSaved] = useState<string | null>(p.hasDraft ? "draft" : null);
  const [dirty, setDirty] = useState(false);
  const [publishing, startPublish] = useTransition();
  const [msg, setMsg] = useState<{ tone: "green" | "red"; text: string } | null>(null);
  const issues = useMemo(() => validateContent(c), [c]);
  const errors = issues.filter((i) => i.level === "error");
  const lsKey = `founders-builder:${p.testId}`;

  // local backup + server autosave
  const update = useCallback((fn: (d: TestContent) => void) => {
    setC((prev) => {
      const next = structuredClone(prev);
      fn(next);
      return next;
    });
    setDirty(true);
  }, []);
  useEffect(() => {
    if (!dirty) return;
    try {
      localStorage.setItem(lsKey, JSON.stringify({ at: Date.now(), c }));
    } catch {}
    const t = setTimeout(async () => {
      const r = await saveDraft(p.testId, c);
      setSaved(r.savedAt);
      setDirty(false);
    }, 2000);
    return () => clearTimeout(t);
  }, [c, dirty, lsKey, p.testId]);
  useEffect(() => {
    const before = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", before);
    return () => window.removeEventListener("beforeunload", before);
  }, [dirty]);

  const publish = () =>
    startPublish(async () => {
      const notes = window.prompt("What changed in this version? (optional)") ?? undefined;
      const r = await publishTest(p.testId, c, notes);
      if ("error" in r && r.error) setMsg({ tone: "red", text: r.error });
      else {
        setMsg({ tone: "green", text: "Published! Students now get this version. Earlier attempts keep the version they were taken on." });
        setSaved(null);
        try {
          localStorage.removeItem(lsKey);
        } catch {}
      }
    });

  const renumber = () =>
    update((d) => {
      let n = 1;
      for (const pt of d.parts)
        for (const g of pt.groups)
          for (const q of g.questions) {
            const k = q.numbers?.length ?? 1;
            q.number = n;
            if (q.numbers) q.numbers = Array.from({ length: k }, (_, i) => n + i);
            n += k;
          }
    });

  // drag & drop (groups within a part, questions within a group)
  const drag = useRef<{ type: "group" | "question"; p: number; g: number; q?: number } | null>(null);
  const drop = (type: "group" | "question", pi: number, gi: number, qi?: number) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.type !== type || d.p !== pi) return;
    update((x) => {
      if (type === "group") {
        const arr = x.parts[pi].groups;
        const [m] = arr.splice(d.g, 1);
        arr.splice(gi, 0, m);
      } else if (d.g === gi && qi !== undefined && d.q !== undefined) {
        const arr = x.parts[pi].groups[gi].questions;
        const [m] = arr.splice(d.q, 1);
        arr.splice(qi, 0, m);
      }
    });
  };

  const isSel = (s: Sel) => JSON.stringify(s) === JSON.stringify(sel);
  const groupRange = (g: QuestionGroup) => {
    const ns = g.questions.flatMap((q) => q.numbers ?? [q.number]);
    return ns.length ? `${Math.min(...ns)}–${Math.max(...ns)}` : "empty";
  };

  return (
    <BlobCtx.Provider value={p.blob}>
    <div className="-mx-4 -my-6 sm:-mx-6 lg:-mx-8 lg:-my-8">
      <div className="sticky top-16 z-20 flex flex-wrap items-center gap-3 border-b border-line bg-paper/95 px-4 py-3 backdrop-blur sm:px-6 lg:px-8">
        <Link href="/admin/tests" className="grid h-9 w-9 place-items-center rounded-xl hover:bg-paper-2" aria-label="Back">
          <ChevronLeft size={18} />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="truncate font-display text-[17px] font-extrabold">{c.title || "Untitled test"}</div>
          <div className="flex flex-wrap items-center gap-2 text-[12px] text-muted">
            <Badge tone={p.status === "published" ? "green" : "amber"}>{p.status}</Badge>
            {p.visibility === "mock_only" ? <Badge tone="dark">mock only</Badge> : null}
            <span className="capitalize">{c.skill}</span> · {countQuestions(c)} questions · {c.durationMin} min · {p.attempts} attempts
            <span>{dirty ? "Saving…" : saved ? (saved === "draft" ? "Unpublished draft" : `Draft saved ${new Date(saved).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`) : "Up to date"}</span>
          </div>
        </div>
        <Button variant="ghost" size="sm" onClick={renumber} title="Number all questions 1, 2, 3…">
          <ListOrdered size={15} /> Renumber
        </Button>
        <Link href={`/admin/tests/${p.testId}/preview`} className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-line-2 bg-card px-3 text-[13px] font-semibold hover:border-ink/40" onClick={async () => { if (dirty) await saveDraft(p.testId, c); }}>
          <Eye size={15} /> Preview
        </Link>
        <Button size="sm" onClick={publish} disabled={publishing || errors.length > 0} title={errors.length ? "Fix the errors first" : "Publish a new version"}>
          <Rocket size={15} /> {publishing ? "Publishing…" : "Publish"}
        </Button>
      </div>
      {msg ? <div className={cx("mx-4 mt-3 rounded-xl px-4 py-2.5 text-[13.5px] font-medium sm:mx-6 lg:mx-8", msg.tone === "green" ? "bg-green-50 text-green" : "bg-red-50 text-red-600")}>{msg.text}</div> : null}

      <div className="grid min-h-[calc(100dvh-8rem)] lg:grid-cols-[280px_minmax(0,1fr)_300px]">
        {/* outline */}
        <aside className="thin-scroll border-b border-line bg-card/60 p-3 lg:sticky lg:top-[7.5rem] lg:h-[calc(100dvh-7.5rem)] lg:overflow-y-auto lg:border-b-0 lg:border-r">
          <button onClick={() => setSel({ kind: "test" })} className={cx("mb-2 w-full rounded-lg px-3 py-2 text-left text-[13px] font-bold", isSel({ kind: "test" }) ? "bg-ink text-white" : "hover:bg-paper-2")}>
            Test details
          </button>
          {c.parts.map((pt, pi) => (
            <div key={pt.id} className="mb-2">
              <button onClick={() => setSel({ kind: "part", p: pi })} className={cx("w-full rounded-lg px-3 py-1.5 text-left text-[13px] font-semibold", isSel({ kind: "part", p: pi }) ? "bg-ink text-white" : "hover:bg-paper-2")}>
                {c.skill === "writing" ? `Task ${pt.task?.number ?? pi + 1}` : `${c.skill === "reading" ? "Passage" : "Part"} ${pt.number}`}
                <span className="ml-1 font-normal opacity-60">{pt.passage?.title ? `· ${pt.passage.title.slice(0, 22)}` : ""}</span>
              </button>
              {pt.groups.map((g, gi) => (
                <div key={g.id} draggable onDragStart={() => (drag.current = { type: "group", p: pi, g: gi })} onDragOver={(e) => e.preventDefault()} onDrop={() => drop("group", pi, gi)} className="ml-3 border-l border-line pl-2">
                  <button onClick={() => setSel({ kind: "group", p: pi, g: gi })} className={cx("flex w-full items-center gap-1 rounded-lg px-2 py-1 text-left text-[12.5px]", isSel({ kind: "group", p: pi, g: gi }) ? "bg-red-50 font-semibold text-red-600" : "hover:bg-paper-2")}>
                    <GripVertical size={12} className="shrink-0 cursor-grab text-muted" />
                    <span className="truncate">
                      Q{groupRange(g)} · {CATEGORY_LABEL[g.category] ?? g.render}
                    </span>
                  </button>
                  <div className="ml-4 flex flex-wrap gap-1 py-1">
                    {g.questions.map((q, qi) => (
                      <button
                        key={q.id}
                        draggable
                        onDragStart={(e) => {
                          e.stopPropagation();
                          drag.current = { type: "question", p: pi, g: gi, q: qi };
                        }}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.stopPropagation();
                          drop("question", pi, gi, qi);
                        }}
                        onClick={() => setSel({ kind: "question", p: pi, g: gi, q: qi })}
                        className={cx(
                          "h-6 min-w-6 rounded border px-1 text-[11px] font-semibold",
                          isSel({ kind: "question", p: pi, g: gi, q: qi }) ? "border-ink bg-ink text-white" : issues.some((i) => i.level === "error" && i.where.endsWith(`Q${q.number}`)) ? "border-red bg-red-50 text-red-600" : "border-line-2 bg-card hover:border-ink",
                        )}
                      >
                        {q.number}
                      </button>
                    ))}
                    <button onClick={() => update((d) => addQuestion(d.parts[pi].groups[gi], d))} className="h-6 rounded border border-dashed border-line-2 px-1.5 text-[11px] text-muted hover:border-ink hover:text-ink" title="Add question">
                      +
                    </button>
                  </div>
                </div>
              ))}
              {c.skill !== "writing" ? (
                <button
                  onClick={() => {
                    update((d) => d.parts[pi].groups.push(newGroup("COMPLETION", d)));
                    setSel({ kind: "group", p: pi, g: c.parts[pi].groups.length });
                  }}
                  className="ml-5 mt-1 flex items-center gap-1 text-[12px] font-semibold text-muted hover:text-ink"
                >
                  <Plus size={12} /> question group
                </button>
              ) : null}
            </div>
          ))}
          {c.skill !== "writing" ? (
            <button
              onClick={() =>
                update((d) => {
                  const n = d.parts.length + 1;
                  d.parts.push({ id: uid(d.skill === "reading" ? "p" : "s"), number: n, title: `Part ${n}`, ...(d.skill === "reading" ? { passage: { title: "", content: "" } } : {}), groups: [] });
                })
              }
              className="mt-2 flex items-center gap-1 px-3 text-[12.5px] font-semibold text-muted hover:text-ink"
            >
              <Plus size={13} /> Add {c.skill === "reading" ? "passage" : "part"}
            </button>
          ) : null}
        </aside>

        {/* editor */}
        <section className="min-w-0 p-4 sm:p-6">
          {sel.kind === "test" ? <TestEditor c={c} update={update} versions={p.versions} /> : null}
          {sel.kind === "part" && c.parts[sel.p] ? <PartEditor c={c} pi={sel.p} update={update} onDelete={() => { update((d) => d.parts.splice(sel.p, 1)); setSel({ kind: "test" }); }} /> : null}
          {sel.kind === "group" && c.parts[sel.p]?.groups[sel.g] ? (
            <GroupEditor
              g={c.parts[sel.p].groups[sel.g]}
              set={(fn) => update((d) => fn(d.parts[sel.p].groups[sel.g]))}
              onDelete={() => {
                update((d) => d.parts[sel.p].groups.splice(sel.g, 1));
                setSel({ kind: "part", p: sel.p });
              }}
              onDuplicate={() => update((d) => d.parts[sel.p].groups.splice(sel.g + 1, 0, { ...structuredClone(d.parts[sel.p].groups[sel.g]), id: uid("g"), questions: d.parts[sel.p].groups[sel.g].questions.map((q) => ({ ...q, id: uid("q") })) }))}
            />
          ) : null}
          {sel.kind === "question" && c.parts[sel.p]?.groups[sel.g]?.questions[sel.q] ? (
            <QuestionEditor
              g={c.parts[sel.p].groups[sel.g]}
              q={c.parts[sel.p].groups[sel.g].questions[sel.q]}
              set={(fn) => update((d) => fn(d.parts[sel.p].groups[sel.g].questions[sel.q]))}
              onDelete={() => {
                update((d) => d.parts[sel.p].groups[sel.g].questions.splice(sel.q, 1));
                setSel({ kind: "group", p: sel.p, g: sel.g });
              }}
              onNext={() => {
                const g = c.parts[sel.p].groups[sel.g];
                if (sel.q + 1 < g.questions.length) setSel({ ...sel, q: sel.q + 1 });
                else {
                  update((d) => addQuestion(d.parts[sel.p].groups[sel.g], d));
                  setSel({ ...sel, q: sel.q + 1 });
                }
              }}
            />
          ) : null}
        </section>

        {/* validation */}
        <aside className="thin-scroll border-t border-line bg-card/60 p-4 lg:sticky lg:top-[7.5rem] lg:h-[calc(100dvh-7.5rem)] lg:overflow-y-auto lg:border-l lg:border-t-0">
          <div className="mb-3 flex items-center gap-2 text-[14px] font-bold">
            {errors.length ? <AlertTriangle size={16} className="text-red" /> : <CheckCircle2 size={16} className="text-green" />}
            {errors.length ? `${errors.length} to fix before publishing` : "Ready to publish"}
          </div>
          <div className="space-y-2">
            {issues.map((i, k) => (
              <IssueCard key={k} i={i} />
            ))}
            {!issues.length ? <p className="text-[12.5px] text-muted">No problems found.</p> : null}
          </div>
        </aside>
      </div>
    </div>
    </BlobCtx.Provider>
  );
}

/** URL field + upload button (audio / images). */
function MediaField({ value, onChange, accept, placeholder }: { value: string; onChange: (v: string) => void; accept: string; placeholder?: string }) {
  const blob = useContext(BlobCtx);
  return (
    <div className="flex items-start gap-2">
      <input className={inputClass} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      <UploadButton accept={accept} blob={blob} onUploaded={onChange} />
    </div>
  );
}

function IssueCard({ i }: { i: Issue }) {
  return (
    <div className={cx("rounded-xl border px-3 py-2 text-[12.5px]", i.level === "error" ? "border-red/20 bg-red-50" : "border-amber/25 bg-amber-50")}>
      <div className="font-semibold">{i.message}</div>
      <div className="text-muted">{i.where}</div>
      <div className="mt-0.5 text-ink-2">→ {i.fix}</div>
    </div>
  );
}

function newGroup(render: RenderType, d: TestContent): QuestionGroup {
  const g: QuestionGroup = { id: uid("g"), render, category: RENDERS.find((r) => r.value === render)!.categories[0], instruction: INSTRUCTIONS[render] ?? "", questions: [] };
  addQuestion(g, d);
  return g;
}

function addQuestion(g: QuestionGroup, d: TestContent) {
  const max = Math.max(0, ...d.parts.flatMap((p) => p.groups.flatMap((x) => x.questions.flatMap((q) => q.numbers ?? [q.number]))));
  const q: Question = { id: uid("q"), number: max + 1, text: g.render === "COMPLETION" ? "[BLANK]" : "", answer: g.render === "MCQ_MULTIPLE" ? [] : "" };
  if (g.render === "MCQ_SINGLE" || g.render === "MCQ_MULTIPLE") q.options = ["A", "B", "C", "D"].map((id) => ({ id, text: "" }));
  if (g.render === "MCQ_MULTIPLE") q.numbers = [max + 1, max + 2];
  g.questions.push(q);
}

const Label = ({ children }: { children: React.ReactNode }) => <div className="mb-1.5 text-[12.5px] font-semibold text-ink-2">{children}</div>;
const Box = ({ children, title, action }: { children: React.ReactNode; title: string; action?: React.ReactNode }) => (
  <div className="mb-5 rounded-2xl border border-line bg-card p-5 shadow-soft">
    <div className="mb-4 flex items-center justify-between">
      <div className="text-[15px] font-bold">{title}</div>
      {action}
    </div>
    <div className="space-y-4">{children}</div>
  </div>
);

function TestEditor({ c, update, versions }: { c: TestContent; update: (fn: (d: TestContent) => void) => void; versions: { id: string; version: number; createdAt: string; notes: string | null }[] }) {
  // the recording the test was opened with; only a new one changes the test time
  const [firstAudio] = useState(c.audioUrl);
  return (
    <>
      <Box title="Test details">
        <div>
          <Label>Title</Label>
          <input className={inputClass} value={c.title} onChange={(e) => update((d) => void (d.title = e.target.value))} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label>Time limit (minutes)</Label>
            <input type="number" min={1} className={inputClass} value={c.durationMin} onChange={(e) => update((d) => void (d.durationMin = Number(e.target.value)))} />
          </div>
          <div>
            <Label>Skill</Label>
            <input className={cx(inputClass, "bg-paper capitalize")} value={c.skill} readOnly />
          </div>
        </div>
        {c.skill === "listening" ? (
          <div>
            <Label>Audio file URL (MP3) — whole test</Label>
            <MediaField accept="audio/*" placeholder="https://…/listening-21.mp3" value={c.audioUrl ?? ""} onChange={(v) => update((d) => void (d.audioUrl = v))} />
            {c.audioUrl ? (
              <audio
                src={c.audioUrl}
                controls
                preload="metadata"
                className="mt-2 w-full"
                onLoadedMetadata={(e) => {
                  const d = e.currentTarget.duration;
                  // test time = recording (whole minutes) + 5 minutes to check answers
                  if (Number.isFinite(d) && d > 0 && c.audioUrl !== firstAudio) update((x) => void (x.durationMin = Math.ceil(d / 60) + 5));
                }}
              />
            ) : null}
          </div>
        ) : null}
        <div>
          <Label>Description (optional)</Label>
          <textarea className={cx(inputClass, "h-20 py-2")} value={c.description ?? ""} onChange={(e) => update((d) => void (d.description = e.target.value))} />
        </div>
      </Box>
      <Box title="Version history">
        {versions.length ? (
          <div className="divide-y divide-line text-[13px]">
            {versions.map((v) => (
              <div key={v.id} className="flex justify-between py-2">
                <span>
                  <b>v{v.version}</b> {v.notes ? <span className="text-muted">· {v.notes}</span> : null}
                </span>
                <span className="text-muted">{new Date(v.createdAt).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-[13px] text-muted">Not published yet.</p>
        )}
      </Box>
    </>
  );
}

function PartEditor({ c, pi, update, onDelete }: { c: TestContent; pi: number; update: (fn: (d: TestContent) => void) => void; onDelete: () => void }) {
  const pt: Part = c.parts[pi];
  const words = (pt.passage?.content ?? "").trim().split(/\s+/).filter(Boolean).length;
  return (
    <Box
      title={c.skill === "writing" ? `Task ${pt.task?.number}` : `${c.skill === "reading" ? "Passage" : "Part"} ${pt.number}`}
      action={
        c.skill !== "writing" ? (
          <Button variant="danger" size="sm" onClick={() => confirm("Delete this part and its questions?") && onDelete()}>
            <Trash2 size={14} /> Delete
          </Button>
        ) : null
      }
    >
      {c.skill === "reading" ? (
        <>
          <div>
            <Label>Passage title</Label>
            <input className={inputClass} value={pt.passage?.title ?? ""} onChange={(e) => update((d) => void (d.parts[pi].passage = { ...(d.parts[pi].passage ?? { content: "" }), title: e.target.value }))} />
          </div>
          <div>
            <Label>Passage text — one paragraph per line (start lines with A, B, C… for lettered paragraphs) · {words} words</Label>
            <textarea className={cx(inputClass, "h-[420px] py-3 font-[Georgia] leading-relaxed")} value={pt.passage?.content ?? ""} onChange={(e) => update((d) => void (d.parts[pi].passage = { ...(d.parts[pi].passage ?? { title: "" }), content: e.target.value }))} />
          </div>
        </>
      ) : null}
      {c.skill === "listening" ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Separate audio for this part (optional)</Label>
              <MediaField accept="audio/*" value={pt.audioUrl ?? ""} onChange={(v) => update((d) => void (d.parts[pi].audioUrl = v || undefined))} />
            </div>
            <div>
              <Label>…or start time in the main audio (seconds)</Label>
              <input type="number" min={0} className={inputClass} value={pt.audioStartSec ?? ""} onChange={(e) => update((d) => void (d.parts[pi].audioStartSec = e.target.value ? Number(e.target.value) : undefined))} />
            </div>
          </div>
          <div>
            <Label>Transcript (optional)</Label>
            <textarea className={cx(inputClass, "h-56 py-3")} value={pt.transcript ?? ""} onChange={(e) => update((d) => void (d.parts[pi].transcript = e.target.value || undefined))} />
          </div>
        </>
      ) : null}
      {c.skill === "writing" && pt.task ? (
        <>
          <div>
            <Label>Task prompt</Label>
            <textarea className={cx(inputClass, "h-32 py-3")} value={pt.task.prompt} onChange={(e) => update((d) => void (d.parts[pi].task!.prompt = e.target.value))} />
          </div>
          <div>
            <Label>Instruction</Label>
            <textarea className={cx(inputClass, "h-24 py-3")} value={pt.task.instruction} onChange={(e) => update((d) => void (d.parts[pi].task!.instruction = e.target.value))} />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <Label>Image URL (Task 1 chart / diagram)</Label>
              <MediaField accept="image/*" value={pt.task.imageUrl ?? ""} onChange={(v) => update((d) => void (d.parts[pi].task!.imageUrl = v || undefined))} />
            </div>
            <div>
              <Label>Minimum words</Label>
              <input type="number" className={inputClass} value={pt.task.minWords} onChange={(e) => update((d) => void (d.parts[pi].task!.minWords = Number(e.target.value)))} />
            </div>
          </div>
          {pt.task.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={pt.task.imageUrl} alt="" className="max-h-64 rounded-lg border border-line" />
          ) : null}
        </>
      ) : null}
    </Box>
  );
}

function OptionsEditor({ options, onChange, roman }: { options: Option[]; onChange: (o: Option[]) => void; roman?: boolean }) {
  const ids = roman ? ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x", "xi", "xii"] : "ABCDEFGHIJKLMNOP".split("");
  return (
    <div className="space-y-2">
      {options.map((o, i) => (
        <div key={i} className="flex gap-2">
          <input className={cx(inputClass, "w-16 text-center font-bold")} value={o.id} onChange={(e) => onChange(options.map((x, k) => (k === i ? { ...x, id: e.target.value } : x)))} />
          <input className={inputClass} value={o.text} placeholder="Option text" onChange={(e) => onChange(options.map((x, k) => (k === i ? { ...x, text: e.target.value } : x)))} />
          <button className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-paper-2 hover:text-red" onClick={() => onChange(options.filter((_, k) => k !== i))} aria-label="Remove option">
            <Trash2 size={15} />
          </button>
        </div>
      ))}
      <Button variant="soft" size="sm" onClick={() => onChange([...options, { id: ids[options.length] ?? String(options.length + 1), text: "" }])}>
        <Plus size={14} /> Add option
      </Button>
    </div>
  );
}

function GroupEditor({ g, set, onDelete, onDuplicate }: { g: QuestionGroup; set: (fn: (g: QuestionGroup) => void) => void; onDelete: () => void; onDuplicate: () => void }) {
  const r = RENDERS.find((x) => x.value === g.render)!;
  return (
    <Box
      title="Question group"
      action={
        <div className="flex gap-2">
          <Button variant="soft" size="sm" onClick={onDuplicate}>
            <Copy size={14} /> Duplicate
          </Button>
          <Button variant="danger" size="sm" onClick={() => confirm("Delete this group and its questions?") && onDelete()}>
            <Trash2 size={14} /> Delete
          </Button>
        </div>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label>Question format</Label>
          <select
            className={inputClass}
            value={g.render}
            onChange={(e) =>
              set((x) => {
                const nr = e.target.value as RenderType;
                x.render = nr;
                x.category = RENDERS.find((z) => z.value === nr)!.categories[0];
                if (!x.instruction.trim()) x.instruction = INSTRUCTIONS[nr] ?? "";
                if ((nr === "MATCHING" || nr === "MAP_LABELING") && !x.options?.length) x.options = ["A", "B", "C", "D"].map((id) => ({ id, text: "" }));
                if (nr === "TABLE_COMPLETION" && !x.table) x.table = { headers: ["Column 1", "Column 2"], rows: [["…", "[BLANK]"]] };
                if (nr === "FLOW_CHART" && !x.flowchart) x.flowchart = { steps: [{ text: "Step 1 [BLANK]" }] };
              })
            }
          >
            {RENDERS.map((x) => (
              <option key={x.value} value={x.value}>
                {x.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label>Question type (for analytics & drills)</Label>
          <select className={inputClass} value={g.category} onChange={(e) => set((x) => void (x.category = e.target.value as QuestionCategory))}>
            {r.categories.map((k) => (
              <option key={k} value={k}>
                {CATEGORY_LABEL[k]}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <Label>Instructions (use **bold** for emphasis)</Label>
        <textarea className={cx(inputClass, "h-28 py-2.5")} value={g.instruction} onChange={(e) => set((x) => void (x.instruction = e.target.value))} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label>Heading above the questions (optional)</Label>
          <input className={inputClass} value={g.title ?? ""} onChange={(e) => set((x) => void (x.title = e.target.value || undefined))} />
        </div>
        <div>
          <Label>Image URL (map, diagram) — optional</Label>
          <MediaField accept="image/*" value={g.imageUrl ?? ""} onChange={(v) => set((x) => void (x.imageUrl = v || undefined))} />
        </div>
      </div>
      {g.render === "MATCHING" || g.render === "MAP_LABELING" || ((g.render === "COMPLETION" || g.render === "FLOW_CHART") && g.options?.length) ? (
        <div>
          <Label>Options box</Label>
          <input className={cx(inputClass, "mb-2")} placeholder="Box title, e.g. List of Headings" value={g.optionsLabel ?? ""} onChange={(e) => set((x) => void (x.optionsLabel = e.target.value || undefined))} />
          <OptionsEditor options={g.options ?? []} onChange={(o) => set((x) => void (x.options = o))} roman={g.category === "MATCHING_HEADINGS"} />
        </div>
      ) : g.render === "COMPLETION" || g.render === "FLOW_CHART" ? (
        <Button variant="soft" size="sm" onClick={() => set((x) => void (x.options = ["A", "B", "C", "D", "E"].map((id) => ({ id, text: "" }))))}>
          <Plus size={14} /> Use a word box (choose letters instead of writing words)
        </Button>
      ) : null}
      {g.render === "TABLE_COMPLETION" ? (
        <div>
          <Label>Table — first line = headers, one row per line, cells separated by “ | ”. Put [BLANK] where answers go (in question order).</Label>
          <textarea
            className={cx(inputClass, "h-40 py-2.5 font-mono text-[13px]")}
            value={[g.table?.headers ?? [], ...(g.table?.rows ?? [])].map((r) => r.join(" | ")).join("\n")}
            onChange={(e) =>
              set((x) => {
                const lines = e.target.value.split("\n").map((l) => l.split("|").map((c) => c.trim()));
                x.table = { headers: lines[0] ?? [], rows: lines.slice(1) };
              })
            }
          />
        </div>
      ) : null}
      {g.render === "FLOW_CHART" ? (
        <div>
          <Label>Flow-chart steps — one per line, [BLANK] where answers go</Label>
          <input className={cx(inputClass, "mb-2")} placeholder="Chart title (optional)" value={g.flowchart?.title ?? ""} onChange={(e) => set((x) => void (x.flowchart = { ...(x.flowchart ?? { steps: [] }), title: e.target.value || undefined }))} />
          <textarea className={cx(inputClass, "h-40 py-2.5")} value={(g.flowchart?.steps ?? []).map((s) => s.text).join("\n")} onChange={(e) => set((x) => void (x.flowchart = { ...(x.flowchart ?? {}), steps: e.target.value.split("\n").map((t) => ({ text: t })) }))} />
        </div>
      ) : null}
      {g.render === "MCQ_MULTIPLE" ? (
        <div className="w-40">
          <Label>Letters to choose</Label>
          <input type="number" min={2} max={4} className={inputClass} value={g.choose ?? 2} onChange={(e) => set((x) => void (x.choose = Number(e.target.value)))} />
        </div>
      ) : null}
      <p className="text-[12px] text-muted">{g.questions.length} question(s) — select a number in the outline to edit it, drag numbers to reorder.</p>
    </Box>
  );
}

function QuestionEditor({ g, q, set, onDelete, onNext }: { g: QuestionGroup; q: Question; set: (fn: (q: Question) => void) => void; onDelete: () => void; onNext: () => void }) {
  const choices = g.render === "TFNG" ? ["TRUE", "FALSE", "NOT GIVEN"] : g.render === "YNNG" ? ["YES", "NO", "NOT GIVEN"] : null;
  const opts = q.options ?? g.options ?? [];
  return (
    <Box
      title={`Question ${q.numbers && q.numbers.length > 1 ? q.numbers.join("–") : q.number}`}
      action={
        <div className="flex gap-2">
          <Button variant="danger" size="sm" onClick={onDelete}>
            <Trash2 size={14} /> Delete
          </Button>
          <Button variant="dark" size="sm" onClick={onNext}>
            Next →
          </Button>
        </div>
      }
    >
      <div className="grid gap-4 sm:grid-cols-[120px_minmax(0,1fr)]">
        <div>
          <Label>Number</Label>
          <input type="number" className={inputClass} value={q.number} onChange={(e) => set((x) => {
            const n = Number(e.target.value);
            x.number = n;
            if (x.numbers) x.numbers = x.numbers.map((_, i) => n + i);
          })} />
        </div>
        <div>
          <Label>{g.render === "COMPLETION" ? "Text with [BLANK] where the answer goes (new lines allowed, **bold** for headings)" : g.render === "MATCHING" ? "Statement / paragraph name" : "Question / statement"}</Label>
          <textarea className={cx(inputClass, "h-24 py-2.5")} value={q.text} onChange={(e) => set((x) => void (x.text = e.target.value))} />
        </div>
      </div>
      {g.render === "MCQ_SINGLE" || g.render === "MCQ_MULTIPLE" ? (
        <div>
          <Label>Options</Label>
          <OptionsEditor options={q.options ?? []} onChange={(o) => set((x) => void (x.options = o))} />
        </div>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label>Correct answer</Label>
          {choices ? (
            <select className={inputClass} value={String(q.answer)} onChange={(e) => set((x) => void (x.answer = e.target.value))}>
              <option value="">—</option>
              {choices.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          ) : g.render === "MCQ_MULTIPLE" ? (
            <div className="flex flex-wrap gap-2">
              {opts.map((o) => {
                const arr = Array.isArray(q.answer) ? q.answer : [];
                const on = arr.includes(o.id);
                return (
                  <button
                    key={o.id}
                    onClick={() =>
                      set((x) => {
                        const next = on ? arr.filter((a) => a !== o.id) : [...arr, o.id].sort();
                        x.answer = next;
                        x.numbers = next.map((_, i) => x.number + i);
                      })
                    }
                    className={cx("h-10 w-10 rounded-xl border text-[14px] font-bold", on ? "border-ink bg-ink text-white" : "border-line-2")}
                  >
                    {o.id}
                  </button>
                );
              })}
            </div>
          ) : opts.length && g.render !== "COMPLETION" ? (
            <select className={inputClass} value={String(q.answer)} onChange={(e) => set((x) => void (x.answer = e.target.value))}>
              <option value="">—</option>
              {opts.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.id} — {o.text.slice(0, 50)}
                </option>
              ))}
            </select>
          ) : (
            <input className={inputClass} value={String(q.answer ?? "")} onChange={(e) => set((x) => void (x.answer = e.target.value))} placeholder="e.g. museum" />
          )}
        </div>
        {g.render === "COMPLETION" || g.render === "TABLE_COMPLETION" || g.render === "FLOW_CHART" ? (
          <div className="grid grid-cols-[minmax(0,1fr)_100px] gap-3">
            <div>
              <Label>Also accept (comma-separated)</Label>
              <input className={inputClass} value={(q.alternatives ?? []).join(", ")} onChange={(e) => set((x) => void (x.alternatives = e.target.value.split(",").map((s) => s.trim()).filter(Boolean)))} placeholder="colour, color" />
            </div>
            <div>
              <Label>Word limit</Label>
              <input type="number" min={1} className={inputClass} value={q.wordLimit ?? ""} onChange={(e) => set((x) => void (x.wordLimit = e.target.value ? Number(e.target.value) : undefined))} />
            </div>
          </div>
        ) : null}
      </div>
      <div>
        <Label>Explanation shown after the test (optional)</Label>
        <textarea className={cx(inputClass, "h-20 py-2.5")} value={q.explanation ?? ""} onChange={(e) => set((x) => void (x.explanation = e.target.value || undefined))} placeholder="Why this is the answer — the student sees it in the review and the PDF." />
      </div>
      <div>
        <Label>Evidence quote (optional)</Label>
        <input className={inputClass} value={q.evidence ?? ""} onChange={(e) => set((x) => void (x.evidence = e.target.value || undefined))} />
      </div>
    </Box>
  );
}
