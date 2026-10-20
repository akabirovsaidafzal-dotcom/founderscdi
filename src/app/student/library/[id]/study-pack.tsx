"use client";

import { Pronounce } from "@/components/vocab/ipa";

import { useRef, useState } from "react";
import { Check, Clock, Download, FileText, ListChecks, PenLine, RotateCcw, Sparkles, X } from "lucide-react";
import type { LibraryExtras } from "@/lib/db/schema";
import Link from "next/link";
import { Badge, Button, Card, buttonClass, cx } from "@/components/ui";

/*
 * Study pack under a library item: key points, a minute-by-minute breakdown (seeks the audio
 * player for podcasts), a C1 word list, a self-check quiz and an IELTS writing task.
 */
export function StudyPack({ id, extras, audioUrl, kind }: { id: string; extras: LibraryExtras; audioUrl: string | null; kind: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const seek = (t: string) => {
    const [m, s] = t.split(":").map(Number);
    if (audio.current) {
      audio.current.currentTime = m * 60 + s;
      void audio.current.play().catch(() => {});
    }
  };

  return (
    <div className="space-y-6">
      {audioUrl ? (
        <Card className="p-4">
          <audio ref={audio} src={audioUrl} controls preload="metadata" className="w-full" />
        </Card>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <a href={`/api/library/${id}/pdf`} className="inline-flex h-10 items-center gap-2 rounded-xl bg-ink px-4 text-[13.5px] font-semibold text-white transition hover:-translate-y-px">
          <FileText size={15} /> Download study sheet (PDF)
        </a>
        {extras.downloadUrl ? (
          <a href={extras.downloadUrl} target="_blank" rel="noopener noreferrer" download className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-card px-4 text-[13.5px] font-semibold transition hover:border-ink/30">
            <Download size={15} /> {extras.downloadLabel ?? "Download"}
          </a>
        ) : null}
        {extras.source?.url ? (
          <a href={extras.source.url} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center gap-2 rounded-xl px-3 text-[13px] font-semibold text-muted transition hover:text-ink">
            Source: {extras.source.name} ↗
          </a>
        ) : extras.source ? (
          <span className="inline-flex h-10 items-center px-2 text-[12.5px] text-muted">{extras.source.name}</span>
        ) : null}
      </div>

      {extras.keyPoints?.length ? (
        <Card className="p-6">
          <SectionTitle icon={<Sparkles size={16} />} title="Key points" />
          <ul className="mt-3 space-y-2.5">
            {extras.keyPoints.map((p, i) => (
              <li key={i} className="flex gap-3 text-[15px] leading-relaxed">
                <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-red-50 text-[11px] font-bold text-red">{i + 1}</span>
                <span>{p}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {extras.timeline?.length ? (
        <Card className="p-6">
          <SectionTitle icon={<Clock size={16} />} title={kind === "video" ? "Minute-by-minute" : "Episode guide"} subtitle={audioUrl ? "Tap a time to jump there." : "Use the times to find each part in the video."} />
          <ol className="relative mt-4 space-y-1 border-l-2 border-line pl-5">
            {extras.timeline.map((t) => (
              <li key={t.t} className="relative">
                <span className="absolute -left-[27px] top-[11px] h-3 w-3 rounded-full border-2 border-white bg-red" />
                <button
                  type="button"
                  onClick={() => seek(t.t)}
                  disabled={!audioUrl}
                  className={cx("flex w-full items-baseline gap-3 rounded-lg px-2 py-1.5 text-left text-[14.5px]", audioUrl ? "hover:bg-paper-2" : "cursor-default")}
                >
                  <span className="tabular w-12 shrink-0 font-bold text-red">{t.t}</span>
                  <span>{t.label}</span>
                </button>
              </li>
            ))}
          </ol>
        </Card>
      ) : null}

      {extras.vocab?.length ? (
        <Card className="overflow-hidden">
          <div className="px-6 pt-6">
            <SectionTitle icon={<ListChecks size={16} />} title="C1 vocabulary" subtitle={`${extras.vocab.length} words and phrases from this ${kind}`} />
          </div>
          <div className="mt-4 divide-y divide-line">
            {extras.vocab.map((v) => (
              <div key={v.word} className="grid gap-1 px-6 py-3 sm:grid-cols-[200px_minmax(0,1fr)]">
                <div>
                  <div className="text-[15px] font-bold">{v.word}</div>
                  <div className="mt-0.5">
                    <Pronounce word={v.word} size="sm" />
                  </div>
                </div>
                <div>
                  <div className="text-[14.5px]">{v.meaning}</div>
                  {v.example ? <div className="mt-0.5 text-[13.5px] italic text-muted">“{v.example}”</div> : null}
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      {extras.quiz?.length ? <Quiz quiz={extras.quiz} /> : null}

      {extras.writingTask ? (
        <Card className="p-6">
          <SectionTitle icon={<PenLine size={16} />} title="Writing Task 2 practice" subtitle="Use ideas and words from this text. Aim for 250+ words in 40 minutes." />
          <p className="mt-3 rounded-xl border-l-4 border-red bg-paper px-4 py-3 text-[15px] font-semibold leading-relaxed">{extras.writingTask}</p>
          <Link href={`/student/library/${id}/write`} className={buttonClass("primary", "md", "mt-4")}>
            <PenLine size={15} /> Write it and get an AI band
          </Link>
        </Card>
      ) : null}
    </div>
  );
}

function SectionTitle({ icon, title, subtitle }: { icon: React.ReactNode; title: string; subtitle?: string }) {
  return (
    <div>
      <div className="flex items-center gap-2 text-[17px] font-bold">
        <span className="text-red">{icon}</span>
        {title}
      </div>
      {subtitle ? <p className="mt-0.5 text-[13px] text-muted">{subtitle}</p> : null}
    </div>
  );
}

function Quiz({ quiz }: { quiz: NonNullable<LibraryExtras["quiz"]> }) {
  const [picked, setPicked] = useState<Record<number, number>>({});
  const [checked, setChecked] = useState(false);
  const score = quiz.filter((q, i) => picked[i] === q.answer).length;
  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <SectionTitle icon={<Check size={16} />} title="Check yourself" subtitle={`${quiz.length} questions`} />
        {checked ? (
          <Badge tone={score / quiz.length >= 0.8 ? "green" : score / quiz.length >= 0.5 ? "amber" : "red"} className="text-[13px]">
            {score} / {quiz.length} correct
          </Badge>
        ) : null}
      </div>
      <div className="mt-4 space-y-5">
        {quiz.map((q, i) => (
          <div key={i}>
            <div className="flex gap-2 text-[15px] font-semibold">
              <span className="qnum">{i + 1}</span>
              <span>{q.q}</span>
            </div>
            <div className="mt-2 grid gap-1.5 pl-9 sm:grid-cols-2">
              {q.options.map((o, oi) => {
                const on = picked[i] === oi;
                const right = checked && oi === q.answer;
                const wrong = checked && on && oi !== q.answer;
                return (
                  <button
                    key={oi}
                    type="button"
                    disabled={checked}
                    onClick={() => setPicked((p) => ({ ...p, [i]: oi }))}
                    className={cx(
                      "flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-[14px] transition",
                      right ? "border-green bg-green-50 font-semibold text-green" : wrong ? "border-red/50 bg-red-50 text-red-600" : on ? "border-ink bg-paper-2 font-semibold" : "border-line hover:border-line-2",
                    )}
                  >
                    {right ? <Check size={14} /> : wrong ? <X size={14} /> : <span className="h-3.5 w-3.5 rounded-full border-2 border-current opacity-40" />}
                    {o}
                  </button>
                );
              })}
            </div>
            {checked && q.why ? <p className="mt-1.5 pl-9 text-[13px] text-muted">{q.why}</p> : null}
          </div>
        ))}
      </div>
      <div className="mt-6 flex gap-2">
        {checked ? (
          <Button
            variant="outline"
            onClick={() => {
              setPicked({});
              setChecked(false);
            }}
          >
            <RotateCcw size={15} /> Try again
          </Button>
        ) : (
          <Button onClick={() => setChecked(true)} disabled={Object.keys(picked).length < quiz.length}>
            Check answers ({Object.keys(picked).length}/{quiz.length})
          </Button>
        )}
      </div>
    </Card>
  );
}
