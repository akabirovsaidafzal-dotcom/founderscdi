"use client";

import { useMemo, useState } from "react";
import type { Annotation, Answers, TestContent } from "@/lib/tests/types";
import { AnnotationProvider, AnnotText, Rich, type Layer } from "./annotate";
import { GroupView, type ReviewItem } from "./questions";
import { ListenBar, useListen } from "./listen-bar";
import { cx } from "@/components/ui";

/*
 * Post-test analysis view: same layout as the exam, read-only, with
 *  ✓/✗ per question, the correct answer, key words underlined,
 *  the evidence sentence marked in the passage ("Show in text"),
 *  and the student's own highlights and notes (still editable).
 */
export function ReviewViewer({
  attemptId,
  content,
  answers,
  review,
  layers,
  annotations: initialAnnotations,
  audioUrl,
}: {
  attemptId: string;
  content: TestContent;
  answers: Answers;
  review: Record<string, ReviewItem>;
  layers: Record<string, Layer[]>;
  annotations: Annotation[];
  /** Listening: the shared test audio (parts may also carry their own). */
  audioUrl?: string | null;
}) {
  const [partIndex, setPartIndex] = useState(0);
  const [onlyMistakes, setOnlyMistakes] = useState(false);
  const [annotations, setAnnotations] = useState(initialAnnotations ?? []);
  const [active, setActive] = useState<string | null>(null);
  const part = content.parts[partIndex];
  const text = part?.passage?.content ?? part?.transcript ?? "";
  const paras = useMemo(() => text.split(/\n\s*\n|\n/).filter((x) => x.trim()), [text]);

  const saveAnnotations = (next: Annotation[]) => {
    setAnnotations(next);
    fetch(`/api/attempts/${attemptId}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ annotations: next }) }).catch(() => {});
  };

  const showEvidence = (qid: string) => {
    setActive(qid);
    const el = document.querySelector(`mark[data-q~="${qid}"]`) as HTMLElement | null;
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.remove("active-ev");
    void el.offsetWidth;
    el.classList.add("active-ev");
  };

  const audio = useListen(content, part, partIndex, audioUrl ?? content.audioUrl ?? null, setActive);

  const groups = part.groups
    .map((g) => ({ ...g, questions: onlyMistakes ? g.questions.filter((q) => review[q.id] && !review[q.id].isCorrect) : g.questions }))
    .filter((g) => g.questions.length);

  const partStats = content.parts.map((p) => {
    const qs = p.groups.flatMap((g) => g.questions).filter((q) => review[q.id]);
    return { right: qs.filter((q) => review[q.id].isCorrect).length, total: qs.length };
  });

  const legend = (
    <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-ink-2">
      <span className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">Key</span>
      <LegendChip>
        <mark className="ev" data-label="1">sentence</mark> correct
      </LegendChip>
      <LegendChip>
        <mark className="ev-wrong" data-label="2">sentence</mark> wrong
      </LegendChip>
      <LegendChip>
        <mark className="ev-skip" data-label="3">sentence</mark> not answered
      </LegendChip>
      <LegendChip>
        <mark className="ans">answer</mark> answer
      </LegendChip>
      <LegendChip>
        <mark className="kw">word</mark> key word
      </LegendChip>
      <LegendChip>
        <mark className="hl px-1">text</mark> your highlight
      </LegendChip>
    </div>
  );

  return (
    <AnnotationProvider value={annotations} onChange={saveAnnotations}>
      <div className="overflow-hidden rounded-2xl border border-line bg-card shadow-soft">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
          {content.parts.map((p, i) => (
            <button
              key={p.id}
              onClick={() => setPartIndex(i)}
              className={cx("h-9 rounded-xl px-3.5 text-[13.5px] font-semibold transition", i === partIndex ? "bg-ink text-white" : "text-muted hover:bg-paper-2 hover:text-ink")}
            >
              {content.skill === "reading" ? `Passage ${p.number}` : content.skill === "writing" ? `Task ${p.task?.number ?? i + 1}` : `Part ${p.number}`}
              {partStats[i].total ? (
                <span className={cx("ml-2 tabular text-[12px]", i === partIndex ? "text-white/70" : "")}>
                  {partStats[i].right}/{partStats[i].total}
                </span>
              ) : null}
            </button>
          ))}
          <div className="flex-1" />
          <label className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-1.5 text-[13px] font-semibold hover:bg-paper-2">
            <input type="checkbox" checked={onlyMistakes} onChange={(e) => setOnlyMistakes(e.target.checked)} className="h-4 w-4 accent-[#ED1515]" />
            Mistakes only
          </label>
        </div>
        <div className="border-b border-line bg-paper/50 px-4 py-2">{legend}</div>
        {audio.src ? <ListenBar a={audio} review={review} part={part} /> : null}

        <div className={cx("exam-root grid", paras.length ? "lg:grid-cols-2" : "")} style={{ background: "#fff" }}>
          {paras.length ? (
            <div className="thin-scroll max-h-[78vh] overflow-y-auto border-b border-line px-5 py-5 lg:border-b-0 lg:border-r sm:px-7">
              {part.passage ? <h2 className="mb-3 text-[20px] font-bold">{part.passage.title}</h2> : <h2 className="mb-3 text-[17px] font-bold">Transcript</h2>}
              <div className="review-text">
              {paras.map((para, i) => (
                <AnnotText key={i} as="p" target={`${part.id}:p:${i}`} text={para.trim()} layers={layers[`${part.id}:p:${i}`] ?? []} className="mb-[1.05em] block" />
              ))}
              </div>
            </div>
          ) : null}
          <div className={cx("thin-scroll overflow-y-auto px-5 py-5 sm:px-7", paras.length ? "max-h-[78vh]" : "")}>
            {content.skill === "listening" && !paras.length ? (
              <div className="mb-5 rounded-md border border-[#e2dfdb] bg-[#eeecea] px-3 py-2 text-[13px] text-[#6b6a70]" style={{ fontFamily: "var(--font-onest)" }}>
                Key words are underlined.
              </div>
            ) : null}
            {groups.length ? (
              groups.map((g) => (
                <GroupView key={g.id} group={g} answers={answers} setAnswer={() => {}} review={review} activeQ={active} onFocusQ={setActive} onEvidence={paras.length ? showEvidence : undefined} listen={audio.src ? audio.listen : undefined} />
              ))
            ) : (
              <div className="py-16 text-center text-[14px] text-muted" style={{ fontFamily: "var(--font-onest)" }}>
                {onlyMistakes ? "No mistakes in this part — well done!" : "No questions in this part."}
              </div>
            )}
          </div>
        </div>
      </div>
    </AnnotationProvider>
  );
}

export function WritingPrompt({ content, task }: { content: TestContent; task: number }) {
  const part = content.parts.find((p) => p.task?.number === task);
  if (!part?.task) return null;
  return (
    <div className="space-y-3">
      <div className="whitespace-pre-line text-[14.5px] font-semibold leading-relaxed">{part.task.prompt}</div>
      {part.task.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={part.task.imageUrl} alt="" className="max-h-80 rounded-lg border border-line" />
      ) : null}
      <Rich text={part.task.instruction} className="text-[13.5px] text-muted" />
    </div>
  );
}

function LegendChip({ children }: { children: React.ReactNode }) {
  return <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-card px-2.5 py-1 text-muted">{children}</span>;
}
