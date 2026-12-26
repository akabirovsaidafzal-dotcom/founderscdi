import { ListChecks, MonitorCheck } from "lucide-react";
import { Frame, today } from "./frame";
import { Eyebrow, Title } from "./heading";

export type Feature = { title: string; body: string };

/**
 * The skills chapter (replaces the features bento; same copy). Listening, Reading and Writing each get a
 * full-height section, copy on the left and their 3D object in an exam-document frame on the right; then
 * Vocabulary, Typing and the Library as a row of three smaller frames. Black and white alternate so the red
 * frames carry; the last row is white frames on brand red, by day and by night. Everything here is real HTML; the 3D layer only fills the frames.
 */
export function Skills({ intro, listening, reading, writing, vocab }: { intro: Feature[]; listening: Feature; reading: Feature; writing: Feature; vocab: Feature }) {
  const date = today();
  const big = [
    { f: listening, n: "01", skill: "Listening", kind: "cd", clip: false, tone: "light" as const, tab: "LISTENING · SECTION 1", meta: [["●", "TRACK 01"], ["TIME", "30:00"], ["DATE", date]] as [string, string][] },
    { f: reading, n: "02", skill: "Reading", kind: "book", clip: true, tone: "dark" as const, tab: "READING · PASSAGE 1", meta: [["●", "Q 1–13"], ["TIME", "60:00"], ["DATE", date]] as [string, string][] },
    { f: writing, n: "03", skill: "Writing", kind: "pen", clip: true, tone: "red" as const, tab: "WRITING · TASK 2", meta: [["●", "250 WORDS"], ["TIME", "40:00"], ["DATE", date]] as [string, string][] },
  ];
  return (
    <section id="features" className="scroll-mt-16">
      <div className="mx-auto max-w-[1240px] px-4 pt-20 sm:px-6 lg:pt-32">
        <Eyebrow>Why students choose it</Eyebrow>
        <Title className="max-w-[18ch]">Everything between you and your target band.</Title>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          {intro.map((f, i) => {
            const Icon = i ? ListChecks : MonitorCheck;
            return (
              <div key={f.title} data-r="" style={{ ["--i" as string]: i }}>
                <div className="l-card h-full rounded-2xl border border-line bg-card p-6 shadow-xs sm:p-8">
                  <span className="l-card-icon grid h-11 w-11 place-items-center rounded-xl bg-red text-white">
                    <Icon size={21} aria-hidden />
                  </span>
                  <div className="mt-5 font-display text-[22px] font-extrabold tracking-[-0.02em]">{f.title}</div>
                  <p className="mt-2 max-w-md text-[16px] leading-relaxed text-ink-2">{f.body}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {big.map((s, i) => (
        <div key={s.n} id={s.skill.toLowerCase()} className={`l-skill ${s.tone === "dark" ? "l-block" : ""}`} data-skill={s.kind}>
          <div className="mx-auto grid max-w-[1240px] items-center gap-12 px-4 py-20 sm:px-6 lg:min-h-[88svh] lg:grid-cols-2 lg:gap-20 lg:py-28">
            {/* the sides alternate on desktop; on phones the copy always comes first */}
            <div className={i % 2 ? "lg:order-2" : ""}>
              <Eyebrow dark={s.tone === "dark"} className="l-mono">
                {s.n} / {s.skill}
              </Eyebrow>
              <h3 data-r="title" className="l-title l-title-xl mt-5 font-display font-extrabold">{s.f.title}</h3>
              <p data-r="" className={`mt-6 max-w-md text-[18px] leading-relaxed ${s.tone === "dark" ? "text-white/80" : "text-ink-2"}`}>{s.f.body}</p>
            </div>
            <Frame kind={s.kind} tab={s.tab} meta={s.meta} clip={s.clip} fill={s.kind === "cd" ? 0.8 : s.kind === "book" ? 0.66 : 0.78} tone={s.tone} className="mx-auto aspect-square w-full max-w-[560px]" />
          </div>
        </div>
      ))}

      <div className="bg-red text-white">
        <div className="mx-auto max-w-[1240px] px-4 py-20 sm:px-6 lg:py-32">
          <div className="grid gap-x-8 gap-y-16 md:grid-cols-3">
            {[
              { kind: "cards", tab: "VOCABULARY · TOPIC 1", title: vocab.title, body: vocab.body, meta: [["●", "UZ · RU"], ["DATE", date]] },
              { kind: "keys", tab: "TYPING · ESSAY", title: "Typing essays", body: "Type model essays at your target band and build speed for the computer test.", meta: [["●", "WPM"], ["DATE", date]] },
              { kind: "library", tab: "LIBRARY · SHELF A", title: "Library", body: "Articles, videos, podcasts and sample essays in one place.", meta: [["●", "BOOKS"], ["DATE", date]] },
            ].map((c) => (
              <div key={c.kind}>
                <Frame kind={c.kind} tab={c.tab} meta={c.meta as [string, string][]} tone="white" fill={c.kind === "keys" ? 1.2 : c.kind === "library" ? 1 : 1.1} className="aspect-[4/3] w-full" />
                <div data-r="" className="mt-14 font-display text-[24px] font-extrabold tracking-[-0.02em]">{c.title}</div>
                <p data-r="" className="mt-2 text-[15.5px] leading-relaxed text-white">{c.body}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
