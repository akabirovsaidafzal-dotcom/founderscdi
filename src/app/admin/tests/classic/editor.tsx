"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Copy, Download, Eye, FileJson, Loader2, Plus, Trash2, Upload, X } from "lucide-react";
import { convertLegacy, type LegacyQ, type LegacyTest } from "@/lib/tests/legacy";
import { countQuestions, validateContent } from "@/lib/tests/engine";
import { Button, Card, CardHeader, Field, Input, Select, Textarea, buttonClass, cx } from "@/components/ui";
import { saveClassic } from "../classic-actions";
import { UploadButton, uploadFile } from "@/components/upload-button";
import { joinMp3 } from "@/lib/mp3-join";

/*
 * Classic editor — the same flow as the old founderscdi.uz admin:
 * section details → passages (or writing tasks) → a flat list of questions added by type.
 * It edits the classic JSON directly (the tests.zip format), so Quick Import / Export are lossless.
 */

const TYPES: { value: string; label: string; group: string }[] = [
  { value: "MCQ_SINGLE", label: "Multiple choice (one answer)", group: "Choice" },
  { value: "MCQ_MULTIPLE", label: "Multiple choice (several answers)", group: "Choice" },
  { value: "TRUE_FALSE_NOT_GIVEN", label: "True / False / Not Given", group: "Identification" },
  { value: "YES_NO_NOT_GIVEN", label: "Yes / No / Not Given", group: "Identification" },
  { value: "MATCHING", label: "Matching (headings, information, features, endings)", group: "Matching" },
  { value: "PLAN_MAP_LABELING", label: "Plan / map / diagram labelling", group: "Matching" },
  { value: "SUMMARY_COMPLETION", label: "Summary completion", group: "Completion" },
  { value: "SENTENCE_COMPLETION", label: "Sentence completion", group: "Completion" },
  { value: "NOTE_COMPLETION", label: "Note completion", group: "Completion" },
  { value: "FORM_COMPLETION", label: "Form completion", group: "Completion" },
  { value: "TABLE_COMPLETION", label: "Table completion", group: "Completion" },
  { value: "FLOW_CHART_COMPLETION", label: "Flow-chart completion", group: "Completion" },
  { value: "SHORT_ANSWER", label: "Short answer", group: "Completion" },
];
const COMPLETION = new Set(["SUMMARY_COMPLETION", "SENTENCE_COMPLETION", "NOTE_COMPLETION", "FORM_COMPLETION", "TABLE_COMPLETION", "FLOW_CHART_COMPLETION", "SHORT_ANSWER"]);
const WITH_OPTIONS = new Set(["MCQ_SINGLE", "MCQ_MULTIPLE", "MATCHING", "PLAN_MAP_LABELING"]);
const DEFAULT_DURATION: Record<string, number> = { READING: 60, LISTENING: 30, WRITING: 60 };

const SAMPLE: LegacyTest = {
  title: "Reading Test 21",
  type: "READING",
  duration: 60,
  description: "",
  passages: [{ id: "passage-1", title: "The Story of Tea", content: "A According to Chinese tradition…" }],
  questions: [
    { id: "q1", number: 1, type: "TRUE_FALSE_NOT_GIVEN", questionRange: "1-2", instruction: "Do the following statements agree with the information given in Reading Passage 1?\nWrite TRUE, FALSE or NOT GIVEN.", questionText: "Tea was first drunk in China.", correctAnswer: "TRUE", passageId: "passage-1", points: 1 },
    { id: "q2", number: 2, type: "TRUE_FALSE_NOT_GIVEN", questionText: "Monks disliked tea.", correctAnswer: "NOT GIVEN", passageId: "passage-1", points: 1 },
    { id: "q3", number: 3, type: "SENTENCE_COMPLETION", questionRange: "3", instruction: "Complete the sentence below. Write NO MORE THAN TWO WORDS from the passage.", questionText: "Leaves fell into the emperor’s [BLANK] water.", correctAnswer: ["boiling", "hot"], wordLimit: 2, passageId: "passage-1", points: 1 },
  ],
};

const uid = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const letters = (n: number) => String.fromCharCode(65 + n);
const answerText = (a: unknown) => (Array.isArray(a) ? a.join(" / ") : typeof a === "string" ? a : "");
const textToAnswer = (type: string, s: string): string | string[] => {
  if (type === "MCQ_MULTIPLE") return s.split(/[\s,/]+/).filter(Boolean).map((x) => x.toUpperCase());
  const parts = s.split(/\s+\/\s+/).map((x) => x.trim()).filter(Boolean);
  return parts.length > 1 ? parts : (parts[0] ?? "");
};

export function ClassicEditor({ testId, initial, advancedHref, blob = false }: { testId?: string; initial: LegacyTest; advancedHref?: string; blob?: boolean }) {
  const router = useRouter();
  const [t, setT] = useState<LegacyTest>(initial);
  const [importOpen, setImportOpen] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);
  const [pending, start] = useTransition();
  const set = (patch: Partial<LegacyTest>) => setT((x) => ({ ...x, ...patch }));
  const setQ = (i: number, patch: Partial<LegacyQ>) => setT((x) => ({ ...x, questions: x.questions.map((q, k) => (k === i ? { ...q, ...patch } : q)) }));

  // a different recording has its parts in different places, so the old start points are dropped
  const setMainAudio = (audioUrl: string) =>
    setT((x) => (audioUrl === (x.audioUrl ?? "") ? x : { ...x, audioUrl, questions: x.questions.map((q) => ({ ...q, partAudioStartSec: undefined })) }));

  // live check with the same converter the server uses
  const check = useMemo(() => {
    try {
      const c = convertLegacy(t);
      return { issues: validateContent(c), count: countQuestions(c), error: null as string | null };
    } catch (e) {
      return { issues: [], count: 0, error: e instanceof Error ? e.message : "This test can't be read yet." };
    }
  }, [t]);
  const errors = check.issues.filter((i) => i.level === "error");

  const isReading = t.type === "READING";
  const isListening = t.type === "LISTENING";
  const isTasks = t.type === "WRITING";
  const nextNumber = () => Math.max(0, ...t.questions.map((q) => (q.number ?? 0) + (Array.isArray(q.correctAnswer) && q.type === "MCQ_MULTIPLE" ? q.correctAnswer.length - 1 : 0))) + 1;

  const addQuestion = (type: string) => {
    const n = nextNumber();
    const prev = t.questions[t.questions.length - 1];
    const startsGroup = !prev || prev.type !== type;
    const q: LegacyQ = {
      id: uid("q"),
      number: n,
      type,
      questionText: COMPLETION.has(type) ? "[BLANK]" : "",
      points: 1,
      correctAnswer: type === "TRUE_FALSE_NOT_GIVEN" ? "TRUE" : type === "YES_NO_NOT_GIVEN" ? "YES" : type === "MCQ_MULTIPLE" ? [] : "",
      ...(isReading ? { passageId: prev?.passageId ?? t.passages?.[0]?.id } : {}),
      ...(COMPLETION.has(type) ? { wordLimit: 2 } : {}),
      ...(startsGroup ? { instruction: "", questionRange: `${n}` } : {}),
      ...(startsGroup && WITH_OPTIONS.has(type) ? { options: ["A", "B", "C", "D"].map((id) => ({ id, text: "" })) } : {}),
      ...(!startsGroup && (type === "MCQ_SINGLE" || type === "MCQ_MULTIPLE") ? { options: ["A", "B", "C", "D"].map((id) => ({ id, text: "" })) } : {}),
    };
    set({ questions: [...t.questions, q] });
  };
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= t.questions.length) return;
    const qs = [...t.questions];
    [qs[i], qs[j]] = [qs[j], qs[i]];
    set({ questions: qs });
  };

  const save = (publish: boolean) =>
    start(async () => {
      setMsg(null);
      const r = await saveClassic({ testId, raw: t, publish });
      if (!r.ok) return setMsg({ tone: "bad", text: r.error });
      setMsg({ tone: "ok", text: r.published ? "Published. Students can take it now." : "Saved as a draft." });
      if (!testId) router.replace(`/admin/tests/${r.id}/classic`);
      else router.refresh();
    });

  const exportJson = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(t, null, 2)], { type: "application/json" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `${t.title.replace(/[^\w -]+/g, "").trim().replace(/\s+/g, "-") || "test"}.json` });
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="dark" onClick={() => setImportOpen(true)}>
            <FileJson size={15} /> Quick import
          </Button>
          <Button variant="outline" onClick={exportJson}>
            <Download size={15} /> Export JSON
          </Button>
          {advancedHref ? (
            <Link href={advancedHref} className={buttonClass("ghost", "md")}>
              Advanced builder
            </Link>
          ) : null}
        </div>

        {/* 1. section */}
        <Card>
          <CardHeader title="Section details" />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label="Title" className="sm:col-span-2">
              <Input value={t.title} onChange={(e) => set({ title: e.target.value })} placeholder="e.g. Academic Reading Test 21" />
            </Field>
            <Field label="Section type">
              <Select value={t.type} onChange={(e) => set({ type: e.target.value, duration: DEFAULT_DURATION[e.target.value] ?? t.duration })}>
                {["READING", "LISTENING", "WRITING"].map((x) => (
                  <option key={x} value={x}>
                    {x[0] + x.slice(1).toLowerCase()}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Duration (minutes)">
              <Input type="number" min={1} max={240} value={t.duration} onChange={(e) => set({ duration: Number(e.target.value) || 0 })} />
            </Field>
            <Field label="Description (optional)" className="sm:col-span-2">
              <Input value={t.description ?? ""} onChange={(e) => set({ description: e.target.value })} />
            </Field>
            {isListening ? (
              <Field label="Audio (whole test) — paste a link or upload an MP3" className="sm:col-span-2">
                <AudioField
                  value={t.audioUrl ?? ""}
                  onChange={setMainAudio}
                  blob={blob}
                  placeholder="https://…/listening-21.mp3"
                  onDuration={(sec) => set({ duration: listeningMinutes(sec) })}
                />
                <JoinParts blob={blob} onJoined={setMainAudio} />
              </Field>
            ) : null}
          </div>
        </Card>

        {/* 2a. passages */}
        {isReading ? (
          <Card>
            <CardHeader
              title="Passages"
              action={
                <Button size="sm" variant="outline" onClick={() => set({ passages: [...(t.passages ?? []), { id: uid("passage"), title: "", content: "" }] })}>
                  <Plus size={14} /> Add passage
                </Button>
              }
            />
            <div className="space-y-4 p-5">
              {(t.passages ?? []).map((p, i) => (
                <div key={p.id} className="rounded-xl border border-line p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <b className="text-[14px]">Passage {i + 1}</b>
                    <button onClick={() => set({ passages: t.passages!.filter((x) => x.id !== p.id) })} className="text-muted hover:text-bad" aria-label="Remove passage">
                      <Trash2 size={15} />
                    </button>
                  </div>
                  <Input value={p.title} onChange={(e) => set({ passages: t.passages!.map((x) => (x.id === p.id ? { ...x, title: e.target.value } : x)) })} placeholder="Passage title" />
                  <Textarea
                    rows={8}
                    className="mt-2"
                    value={p.content}
                    onChange={(e) => set({ passages: t.passages!.map((x) => (x.id === p.id ? { ...x, content: e.target.value } : x)) })}
                    placeholder="Paste the passage. Keep paragraph letters (A, B…) at the start of paragraphs."
                  />
                </div>
              ))}
              {!t.passages?.length ? <p className="text-[13px] text-muted">Add the passages first, then the questions.</p> : null}
            </div>
          </Card>
        ) : null}

        {/* 2b. writing tasks */}
        {isTasks ? (
          <Card>
            <CardHeader
              title="Tasks"
              action={
                <Button size="sm" variant="outline" onClick={() => set({ questions: [...t.questions, { id: uid("task"), type: "SHORT_ANSWER", questionText: "", instruction: "", points: 1 }] })}>
                  <Plus size={14} /> Add
                </Button>
              }
            />
            <div className="space-y-4 p-5">
              {t.questions.map((q, i) => (
                <div key={q.id} className="rounded-xl border border-line p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <b className="text-[14px]">{t.type === "WRITING" ? `Task ${i + 1}` : `Part ${i + 1}`}</b>
                    <button onClick={() => set({ questions: t.questions.filter((x) => x.id !== q.id) })} className="text-muted hover:text-bad" aria-label="Remove">
                      <Trash2 size={15} />
                    </button>
                  </div>
                  <Textarea rows={5} value={q.questionText ?? ""} onChange={(e) => setQ(i, { questionText: e.target.value })} placeholder={t.type === "WRITING" ? "The task prompt…" : "Questions / cue card…"} />
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <Input value={q.instruction ?? ""} onChange={(e) => setQ(i, { instruction: e.target.value })} placeholder={t.type === "WRITING" ? "e.g. Write at least 150 words." : "Instruction"} />
                    </div>
                  {t.type === "WRITING" ? (
                    <div className="mt-2">
                      <ImageField value={q.imageUrl ?? ""} onChange={(v) => setQ(i, { imageUrl: v || undefined })} blob={blob} placeholder="Chart / diagram for Task 1 (optional): link or upload" />
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </Card>
        ) : null}

        {/* 3. questions */}
        {!isTasks ? (
          <Card>
            <CardHeader
              title={`Questions (${check.count})`}
              action={
                <Select value="" onChange={(e) => e.target.value && addQuestion(e.target.value)} className="h-9 w-auto min-w-[210px]" aria-label="Add question">
                  <option value="">+ Add question…</option>
                  {["Choice", "Identification", "Matching", "Completion"].map((g) => (
                    <optgroup key={g} label={g}>
                      {TYPES.filter((x) => x.group === g).map((x) => (
                        <option key={x.value} value={x.value}>
                          {x.label}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </Select>
              }
            />
            <div className="space-y-3 p-5">
              {t.questions.map((q, i) => (
                <QuestionCard key={q.id} q={q} i={i} t={t} setQ={setQ} move={move} blob={blob} remove={() => set({ questions: t.questions.filter((_, k) => k !== i) })} />
              ))}
              {!t.questions.length ? <p className="text-[13px] text-muted">Use “Add question…” — a new type starts a new group with its own instruction.</p> : null}
            </div>
          </Card>
        ) : null}
      </div>

      {/* side panel */}
      <aside className="space-y-4 xl:sticky xl:top-20 xl:self-start">
        <Card className="p-5">
          <div className="text-[13px] font-semibold text-muted">{t.type[0] + t.type.slice(1).toLowerCase()} · {t.duration} min · {isTasks ? `${t.questions.length} task(s)` : `${check.count} questions`}</div>
          <div className={cx("mt-3 rounded-lg px-3 py-2 text-[13px] font-semibold", check.error || errors.length ? "bg-bad-bg text-bad" : "bg-ok-bg text-ok")}>
            {check.error ? check.error : errors.length ? `${errors.length} problem${errors.length > 1 ? "s" : ""} to fix before publishing` : "Ready to publish"}
          </div>
          {check.issues.length ? (
            <ul className="mt-3 max-h-64 space-y-1.5 overflow-y-auto text-[12.5px] thin-scroll">
              {check.issues.slice(0, 30).map((x, k) => (
                <li key={k} className="flex gap-2">
                  <span className={cx("mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full", x.level === "error" ? "bg-bad" : "bg-skip-line")} />
                  <span>
                    <b>{x.where}:</b> {x.message}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="mt-4 grid gap-2">
            <Button disabled={pending} onClick={() => save(true)}>
              {pending ? <Loader2 size={15} className="animate-spin" /> : null} Publish
            </Button>
            <Button variant="outline" disabled={pending} onClick={() => save(false)}>
              Save draft
            </Button>
            {testId ? (
              <Link href={`/admin/tests/${testId}/preview`} className={buttonClass("ghost", "md")}>
                <Eye size={15} /> Preview as student
              </Link>
            ) : null}
          </div>
          {msg ? <p className={cx("mt-3 rounded-lg px-3 py-2 text-[13px]", msg.tone === "ok" ? "bg-ok-bg text-ok" : "bg-bad-bg text-bad")}>{msg.text}</p> : null}
        </Card>
        <Card className="p-5 text-[12.5px] leading-relaxed text-ink-2">
          <b className="text-ink">How groups work</b>
          <p className="mt-1">A question with an <b>instruction</b> starts a new group (“Questions 1–5”). Questions after it, of the same type, join that group. Write <code>[BLANK]</code> where students type. Several accepted answers: <code>colour / color</code>.</p>
        </Card>
      </aside>

      {importOpen ? (
        <ImportModal
          onClose={() => setImportOpen(false)}
          onImport={(x) => {
            setT(x);
            setImportOpen(false);
            setMsg({ tone: "ok", text: "Imported. Check the problems list, then publish." });
          }}
        />
      ) : null}
    </div>
  );
}

function QuestionCard({ q, i, t, setQ, move, remove, blob }: { q: LegacyQ; i: number; t: LegacyTest; setQ: (i: number, p: Partial<LegacyQ>) => void; move: (i: number, d: -1 | 1) => void; remove: () => void; blob: boolean }) {
  const starts = q.instruction !== undefined;
  const typeLabel = TYPES.find((x) => x.value === q.type)?.label ?? q.type;
  const options = q.options ?? [];
  const setOpt = (k: number, text: string) => setQ(i, { options: options.map((o, j) => (j === k ? { ...o, text } : o)) });
  return (
    <div className={cx("rounded-xl border p-4", starts ? "border-ink/25 bg-paper/50" : "border-line")}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="tabular grid h-7 min-w-7 place-items-center rounded-md border border-ink/30 bg-card px-1.5 text-[12px] font-bold">{q.number}</span>
        <span className="text-[12.5px] font-semibold text-ink-2">{typeLabel}</span>
        {starts ? <span className="rounded-full bg-ink px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-white">Group start</span> : null}
        <div className="ml-auto flex items-center gap-1">
          <button onClick={() => move(i, -1)} className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-paper-2" aria-label="Move up">
            <ArrowUp size={14} />
          </button>
          <button onClick={() => move(i, 1)} className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-paper-2" aria-label="Move down">
            <ArrowDown size={14} />
          </button>
          <button onClick={remove} className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-bad-bg hover:text-bad" aria-label="Delete question">
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      {starts ? (
        <div className="mt-3 grid gap-2 sm:grid-cols-[110px_minmax(0,1fr)]">
          <Input value={q.questionRange ?? ""} onChange={(e) => setQ(i, { questionRange: e.target.value })} placeholder="Range 1-5" aria-label="Question range" />
          <Input value={q.title ?? ""} onChange={(e) => setQ(i, { title: e.target.value })} placeholder="Group title (optional), e.g. Poppy Reserve" aria-label="Group title" />
          <Textarea rows={2} className="sm:col-span-2" value={q.instruction ?? ""} onChange={(e) => setQ(i, { instruction: e.target.value })} placeholder="Instruction, e.g. Write NO MORE THAN TWO WORDS from the passage for each answer." />
          <div className="sm:col-span-2">
            <ImageField value={q.imageUrl ?? ""} onChange={(v) => setQ(i, { imageUrl: v || undefined })} blob={blob} placeholder="Map, plan or diagram (optional): link or upload" />
          </div>
          {t.type === "LISTENING" ? (
            <div className="sm:col-span-2">
              <AudioField value={q.partAudioUrl ?? ""} onChange={(v) => setQ(i, { partAudioUrl: v || undefined })} blob={blob} placeholder="Part audio (optional, if each part has its own MP3): link or upload" />
            </div>
          ) : null}
          {q.type === "MATCHING" || q.type === "PLAN_MAP_LABELING" ? (
            <>
              <Input value={q.questionsLabel ?? ""} onChange={(e) => setQ(i, { questionsLabel: e.target.value || undefined })} placeholder="Questions label (e.g. Paragraphs)" />
              <Input value={q.optionsLabel ?? ""} onChange={(e) => setQ(i, { optionsLabel: e.target.value || undefined })} placeholder="Options label (e.g. List of Headings)" />
            </>
          ) : null}
        </div>
      ) : (
        <button onClick={() => setQ(i, { instruction: "", questionRange: `${q.number}` })} className="mt-2 text-[12px] font-semibold text-muted hover:text-ink">
          + Start a new group here
        </button>
      )}

      <div className="mt-3 grid gap-2 sm:grid-cols-[90px_minmax(0,1fr)]">
        <Input type="number" value={q.number ?? ""} onChange={(e) => setQ(i, { number: Number(e.target.value) || undefined })} aria-label="Question number" />
        <Textarea rows={2} value={q.questionText ?? ""} onChange={(e) => setQ(i, { questionText: e.target.value })} placeholder={COMPLETION.has(q.type) ? "Text with [BLANK] where the answer goes" : "Question / statement"} />
      </div>

      {(WITH_OPTIONS.has(q.type) && (starts || q.type.startsWith("MCQ"))) || options.length ? (
        <div className="mt-3 space-y-1.5">
          <div className="text-[12px] font-semibold text-muted">Options</div>
          {options.map((o, k) => (
            <div key={k} className="flex items-center gap-2">
              <Input value={o.id} onChange={(e) => setQ(i, { options: options.map((x, j) => (j === k ? { ...x, id: e.target.value } : x)) })} className="w-16 text-center" aria-label="Option letter" />
              <Input value={o.text} onChange={(e) => setOpt(k, e.target.value)} placeholder={`Option ${o.id}`} />
              <button onClick={() => setQ(i, { options: options.filter((_, j) => j !== k) })} className="hit-44 text-muted hover:text-bad" aria-label="Remove option">
                <X size={15} />
              </button>
            </div>
          ))}
          <button onClick={() => setQ(i, { options: [...options, { id: q.type === "MATCHING" && options[0]?.id && /^[ivx]+$/.test(options[0].id) ? toRoman(options.length + 1) : letters(options.length), text: "" }] })} className="text-[12.5px] font-semibold text-red">
            + Add option
          </button>
        </div>
      ) : null}

      {q.type === "TABLE_COMPLETION" && starts ? <JsonField label="Table (headers + rows, [BLANK] in cells)" value={q.tableData} onChange={(v) => setQ(i, { tableData: v as LegacyQ["tableData"] })} sample={{ headers: ["Column 1", "Column 2"], rows: [["Cell", "[BLANK]"]] }} /> : null}
      {q.type === "FLOW_CHART_COMPLETION" && starts ? <JsonField label="Flow chart (title + steps)" value={q.flowchartData} onChange={(v) => setQ(i, { flowchartData: v as LegacyQ["flowchartData"] })} sample={{ title: "Process", steps: [{ text: "Step 1: [BLANK]" }] }} /> : null}

      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {q.type === "TRUE_FALSE_NOT_GIVEN" || q.type === "YES_NO_NOT_GIVEN" ? (
          <Select value={answerText(q.correctAnswer)} onChange={(e) => setQ(i, { correctAnswer: e.target.value })} aria-label="Correct answer">
            {(q.type === "TRUE_FALSE_NOT_GIVEN" ? ["TRUE", "FALSE", "NOT GIVEN"] : ["YES", "NO", "NOT GIVEN"]).map((x) => (
              <option key={x}>{x}</option>
            ))}
          </Select>
        ) : (
          <Input
            className="sm:col-span-2"
            value={answerText(q.correctAnswer)}
            onChange={(e) => setQ(i, { correctAnswer: textToAnswer(q.type, e.target.value) })}
            placeholder={q.type === "MCQ_MULTIPLE" ? "Correct letters, e.g. A, D" : WITH_OPTIONS.has(q.type) ? "Correct letter, e.g. C" : "Answer — alternatives: colour / color"}
            aria-label="Correct answer"
          />
        )}
        {COMPLETION.has(q.type) ? (
          <Select value={String(q.wordLimit ?? "")} onChange={(e) => setQ(i, { wordLimit: Number(e.target.value) || undefined })} aria-label="Word limit">
            <option value="">No word limit</option>
            {[1, 2, 3, 4].map((n) => (
              <option key={n} value={n}>
                Max {n} word{n > 1 ? "s" : ""}
              </option>
            ))}
          </Select>
        ) : null}
        {t.type === "READING" && t.passages?.length ? (
          <Select value={q.passageId ?? ""} onChange={(e) => setQ(i, { passageId: e.target.value })} aria-label="Linked passage">
            {t.passages.map((p, k) => (
              <option key={p.id} value={p.id}>
                Passage {k + 1}
              </option>
            ))}
          </Select>
        ) : null}
        {COMPLETION.has(q.type) ? (
          <label className="flex items-center gap-2 text-[12.5px] text-ink-2">
            <input type="checkbox" checked={!!q.isInSameLine} onChange={(e) => setQ(i, { isInSameLine: e.target.checked || undefined })} className="h-4 w-4 accent-[#ed1515]" /> Same line as previous
          </label>
        ) : null}
      </div>
    </div>
  );
}

function JsonField({ label, value, onChange, sample }: { label: string; value: unknown; onChange: (v: unknown) => void; sample: unknown }) {
  const [text, setText] = useState(() => JSON.stringify(value ?? sample, null, 2));
  const [bad, setBad] = useState(false);
  return (
    <div className="mt-3">
      <div className="text-[12px] font-semibold text-muted">{label}</div>
      <Textarea
        rows={5}
        className={cx("mt-1 font-mono text-[12.5px]", bad && "border-bad")}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          try {
            onChange(JSON.parse(e.target.value));
            setBad(false);
          } catch {
            setBad(true);
          }
        }}
      />
    </div>
  );
}

function ImportModal({ onClose, onImport }: { onClose: () => void; onImport: (t: LegacyTest) => void }) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const go = () => {
    setError(null);
    try {
      const j = JSON.parse(text);
      if (!j.title || !j.type || !j.duration) return setError("Missing title, type or duration.");
      if (!Array.isArray(j.questions)) return setError("“questions” must be a list.");
      onImport({ ...j, type: String(j.type).toUpperCase() });
    } catch {
      setError("This isn’t valid JSON.");
    }
  };
  return (
    <div className="backdrop-enter fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="sheet-enter w-full max-w-2xl rounded-2xl bg-card p-5 shadow-pop" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <div className="font-display text-[18px] font-extrabold">Quick import</div>
          <button onClick={onClose} className="text-muted hover:text-ink" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <p className="mt-1 text-[13px] text-muted">Paste the section JSON (old founderscdi.uz / tests.zip format, or a File converter result).</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button onClick={() => setText(JSON.stringify(SAMPLE, null, 2))} className={buttonClass("ghost", "sm")}>
            <Copy size={14} /> Load sample
          </button>
          <label className={cx(buttonClass("ghost", "sm"), "cursor-pointer")}>
            <Upload size={14} /> Choose .json file
            <input type="file" accept=".json" className="hidden" onChange={async (e) => setText((await e.target.files?.[0]?.text()) ?? "")} />
          </label>
        </div>
        <Textarea rows={14} className="mt-3 font-mono text-[12.5px]" value={text} onChange={(e) => setText(e.target.value)} placeholder='{ "title": "…", "type": "READING", "duration": 60, "passages": [], "questions": [] }' />
        {error ? <p className="mt-2 rounded-lg bg-bad-bg px-3 py-2 text-[13px] text-bad">{error}</p> : null}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="dark" onClick={go} disabled={!text.trim()}>
            Import
          </Button>
        </div>
      </div>
    </div>
  );
}

function toRoman(n: number) {
  const r = ["", "i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x", "xi", "xii"];
  return r[n] ?? String(n);
}

/** Picture: paste a link or upload a file; it is shown below so it can be checked before publishing. */
function ImageField({ value, onChange, blob, placeholder }: { value: string; onChange: (v: string) => void; blob: boolean; placeholder: string }) {
  const [broken, setBroken] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-start gap-2">
        <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label="Picture link" className="min-w-0 flex-1" />
        <UploadButton accept=".png,.jpg,.jpeg,.webp,.gif" blob={blob} onUploaded={onChange} label="Upload picture" />
      </div>
      {value && broken === value ? <p className="text-[12.5px] font-medium text-bad">This picture doesn’t load. Upload it again.</p> : null}
      {value && broken !== value ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={value} alt="Picture students will see" onError={() => setBroken(value)} className="max-h-64 max-w-full rounded-lg border border-line bg-white" />
      ) : null}
    </div>
  );
}

/** Listening time = the recording, rounded up to whole minutes, + 5 minutes to check the answers. */
const listeningMinutes = (sec: number) => Math.ceil(sec / 60) + 5;
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

/**
 * Audio: paste a link or upload a file (MP3, M4A, WAV, OGG); a player appears so the file can be checked.
 * With `onDuration`, the recording's length is reported once it is known (used to set the test time).
 */
function AudioField({ value, onChange, blob, placeholder, onDuration }: { value: string; onChange: (v: string) => void; blob: boolean; placeholder?: string; onDuration?: (sec: number) => void }) {
  const [len, setLen] = useState<number | null>(null);
  // only a newly added / replaced recording changes the time; reopening a test keeps the saved time
  const [first] = useState(value);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-start gap-2">
        <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="min-w-0 flex-1" />
        <UploadButton accept="audio/*,.mp3,.m4a,.wav,.ogg,.aac" blob={blob} onUploaded={onChange} label="Upload audio" />
      </div>
      {value ? (
        <audio
          src={value}
          controls
          preload="metadata"
          className="h-10 w-full"
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (!Number.isFinite(d) || d <= 0) return;
            setLen(d);
            if (value !== first) onDuration?.(d);
          }}
        />
      ) : null}
      {onDuration && len && value !== first ? (
        <p className="text-[12.5px] text-ok">
          Recording {mmss(len)} → test time set to <b>{listeningMinutes(len)} min</b> (+5 min to check answers). You can still change it above.
        </p>
      ) : null}
    </div>
  );
}

/**
 * Have the parts as separate MP3s? Join them into one full recording in the browser (no re-encoding),
 * upload it and use it as the whole-test audio. Part order = the list order.
 */
function JoinParts({ blob, onJoined }: { blob: boolean; onJoined: (url: string) => void }) {
  const [open, setOpen] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const move = (i: number, d: number) =>
    setFiles((l) => {
      const j = i + d;
      if (j < 0 || j >= l.length) return l;
      const n = [...l];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  const go = async () => {
    setErr(null);
    try {
      setBusy("Joining…");
      const full = await joinMp3(files);
      setBusy("Uploading… 0%");
      const url = await uploadFile(full, blob, (p) => setBusy(`Uploading… ${p}%`));
      onJoined(url);
      setFiles([]);
      setOpen(false);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Joining failed.");
    } finally {
      setBusy(null);
    }
  };
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-2 text-[12.5px] font-semibold text-ink-2 underline decoration-line-2 underline-offset-4 hover:text-ink">
        Have Part 1–4 as separate MP3s? Join them into one recording
      </button>
    );
  return (
    <div className="mt-3 space-y-3 rounded-xl border border-line bg-paper/60 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[13px] font-semibold">Join part recordings (MP3)</div>
        <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="text-muted hover:text-ink">
          <X size={15} />
        </button>
      </div>
      <label className="flex cursor-pointer items-center justify-center rounded-lg border-[1.5px] border-dashed border-line-2 bg-card px-3 py-3 text-[13px] font-semibold text-ink-2 transition hover:border-ink/40">
        Choose the part files (you can select several at once)
        <input
          type="file"
          multiple
          accept=".mp3,audio/mpeg"
          className="sr-only"
          onChange={(e) => {
            const add = [...(e.target.files ?? [])];
            setFiles((l) => [...l, ...add].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })));
            e.target.value = "";
          }}
        />
      </label>
      {files.length ? (
        <ol className="space-y-1.5">
          {files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="flex items-center gap-2 rounded-lg border border-line bg-card px-2.5 py-1.5 text-[13px]">
              <span className="tabular w-12 shrink-0 font-semibold text-muted">Part {i + 1}</span>
              <span className="min-w-0 flex-1 truncate">{f.name}</span>
              <span className="tabular shrink-0 text-[12px] text-muted">{(f.size / 1024 / 1024).toFixed(1)} MB</span>
              <button type="button" aria-label="Move up" onClick={() => move(i, -1)} className="text-muted hover:text-ink"><ArrowUp size={14} /></button>
              <button type="button" aria-label="Move down" onClick={() => move(i, 1)} className="text-muted hover:text-ink"><ArrowDown size={14} /></button>
              <button type="button" aria-label="Remove" onClick={() => setFiles((l) => l.filter((_, k) => k !== i))} className="text-muted hover:text-bad"><Trash2 size={14} /></button>
            </li>
          ))}
        </ol>
      ) : null}
      {err ? <p className="text-[12.5px] font-semibold text-bad">{err}</p> : null}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" size="sm" variant="dark" disabled={files.length < 2 || !!busy} onClick={go}>
          {busy ? <Loader2 size={14} className="animate-spin" /> : null} {busy ?? "Join and upload"}
        </Button>
        <span className="text-[12px] text-muted">{files.length < 2 ? "Add at least two parts." : "The full recording replaces the whole-test audio and sets the test time."}</span>
      </div>
    </div>
  );
}
