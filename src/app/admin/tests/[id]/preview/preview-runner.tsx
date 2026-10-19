"use client";

import { useMemo, useState } from "react";
import type { Answers, TestContent } from "@/lib/tests/types";
import { scoreAttempt } from "@/lib/tests/engine";
import { buildReview } from "@/lib/review";
import { AnnotationProvider, AnnotText, Rich } from "@/components/exam/annotate";
import { GroupView } from "@/components/exam/questions";
import { ReviewViewer } from "@/components/exam/review-viewer";
import { Button, cx } from "@/components/ui";

/** Exactly what students see, without saving anything. "Check answers" shows the post-test review. */
export function PreviewRunner({ content }: { content: TestContent }) {
  const [answers, setAnswers] = useState<Answers>({});
  const [part, setPart] = useState(0);
  const [checked, setChecked] = useState(false);
  const review = useMemo(() => (checked ? buildReview(content, scoreAttempt(content, answers)) : null), [checked, content, answers]);
  const pt = content.parts[part];
  if (checked && review)
    return (
      <div className="space-y-3">
        <Button variant="outline" onClick={() => setChecked(false)}>
          ← Back to the test
        </Button>
        <ReviewViewer attemptId="preview" content={content} answers={answers} review={review.review} layers={review.layers} annotations={[]} />
      </div>
    );
  return (
    <AnnotationProvider value={[]} onChange={() => {}} enabled={false}>
      <div className="overflow-hidden rounded-2xl border border-line bg-card shadow-soft">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
          {content.parts.map((p, i) => (
            <button key={p.id} onClick={() => setPart(i)} className={cx("h-9 rounded-xl px-3.5 text-[13.5px] font-semibold", i === part ? "bg-ink text-white" : "text-muted hover:bg-paper-2")}>
              {content.skill === "writing" ? `Task ${p.task?.number ?? i + 1}` : `Part ${p.number}`}
            </button>
          ))}
          <div className="flex-1" />
          {content.skill !== "writing" ? <Button size="sm" onClick={() => setChecked(true)}>Check answers</Button> : null}
        </div>
        {content.skill === "listening" && (pt.audioUrl ?? content.audioUrl) ? <audio src={pt.audioUrl ?? content.audioUrl} controls className="w-full border-b border-line" /> : null}
        <div className={cx("exam-root grid", pt.passage ? "lg:grid-cols-2" : "")}>
          {pt.passage ? (
            <div className="thin-scroll max-h-[75vh] overflow-y-auto border-b border-line p-6 lg:border-b-0 lg:border-r">
              <h2 className="mb-3 text-[20px] font-bold">{pt.passage.title}</h2>
              {pt.passage.content
                .split(/\n\s*\n|\n/)
                .filter((x) => x.trim())
                .map((para, i) => (
                  <AnnotText key={i} as="p" target={`${pt.id}:p:${i}`} text={para.trim()} className="exam-text mb-4 text-justify" />
                ))}
            </div>
          ) : null}
          <div className="thin-scroll max-h-[75vh] overflow-y-auto p-6">
            {pt.task ? (
              <>
                <div className="mb-3 whitespace-pre-line font-semibold">{pt.task.prompt}</div>
                {pt.task.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={pt.task.imageUrl} alt="" className="mb-3 max-h-80 rounded border" />
                ) : null}
                <Rich text={pt.task.instruction} className="mb-3 text-[#3a3b40]" />
                <textarea className="h-60 w-full rounded border border-[#6b6a70] p-3" placeholder="Students type their answer here" />
              </>
            ) : null}
            {pt.groups.map((g) => (
              <GroupView key={g.id} group={g} answers={answers} setAnswer={(id, v) => setAnswers((a) => ({ ...a, [id]: v }))} />
            ))}
          </div>
        </div>
      </div>
    </AnnotationProvider>
  );
}
