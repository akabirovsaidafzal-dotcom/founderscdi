import { Frame, today } from "./frame";

export type Feature = { title: string; body: string };

/**
 * The skills chapter (replaces the features bento; same copy). Listening, Reading and Writing each get a
 * full-height section, copy on the left and their 3D object in an exam-document frame on the right; then
 * Vocabulary, Typing and the Library as a row of three smaller frames. Black and white alternate so the red
 * frames carry. Everything here is real HTML; the 3D layer only fills the frames.
 */
export function Skills({ intro, listening, reading, writing, vocab }: { intro: Feature[]; listening: Feature; reading: Feature; writing: Feature; vocab: Feature }) {
  const date = today();
  const big = [
    { f: listening, n: "01", skill: "Listening", kind: "cd", clip: false, tone: "light" as const, tab: "LISTENING · SECTION 1", meta: [["●", "TRACK 01"], ["TIME", "30:00"], ["DATE", date]] as [string, string][] },
    { f: reading, n: "02", skill: "Reading", kind: "book", clip: true, tone: "dark" as const, tab: "READING · PASSAGE 1", meta: [["●", "Q 1–13"], ["TIME", "60:00"], ["DATE", date]] as [string, string][] },
    { f: writing, n: "03", skill: "Writing", kind: "pen", clip: true, tone: "light" as const, tab: "WRITING · TASK 2", meta: [["●", "250 WORDS"], ["TIME", "40:00"], ["DATE", date]] as [string, string][] },
  ];
  return (
    <section id="features" className="scroll-mt-16">
      <div className="mx-auto max-w-[1180px] px-4 pt-16 sm:px-6 lg:pt-24">
        <div className="l-mono text-[12px] font-medium uppercase tracking-[0.14em] text-red-deep">Why students choose it</div>
        <h2 className="mt-2 max-w-2xl font-display text-[32px] font-extrabold leading-tight tracking-[-0.02em] sm:text-[40px]">Everything between you and your target band.</h2>
        <div className="mt-8 grid gap-6 border-t border-line pt-6 sm:grid-cols-2">
          {intro.map((f) => (
            <div key={f.title}>
              <div className="font-display text-[17px] font-extrabold">{f.title}</div>
              <p className="mt-1 text-[15px] leading-relaxed text-ink-2">{f.body}</p>
            </div>
          ))}
        </div>
      </div>

      {big.map((s) => (
        <div key={s.n} className={`l-skill ${s.tone === "dark" ? "bg-void text-white" : ""}`} data-skill={s.kind}>
          <div className="mx-auto grid max-w-[1180px] items-center gap-10 px-4 py-16 sm:px-6 lg:min-h-[88svh] lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:py-20">
            <div>
              <div className={`l-mono text-[12.5px] font-medium tracking-[0.12em] ${s.tone === "dark" ? "text-white/70" : "text-ink-2"}`}>
                <span className="text-red">{s.n}</span> / {s.skill.toUpperCase()}
              </div>
              <h3 className="mt-3 font-display text-[34px] font-extrabold leading-[1.05] tracking-[-0.025em] sm:text-[46px]">{s.f.title}</h3>
              <p className={`mt-4 max-w-md text-[17px] leading-relaxed ${s.tone === "dark" ? "text-white/80" : "text-ink-2"}`}>{s.f.body}</p>
            </div>
            <Frame kind={s.kind} tab={s.tab} meta={s.meta} clip={s.clip} fill={s.kind === "cd" ? 0.8 : s.kind === "book" ? 0.66 : 0.78} tone={s.tone} className="mx-auto aspect-square w-full max-w-[540px]" />
          </div>
        </div>
      ))}

      <div className="bg-void text-white">
        <div className="mx-auto max-w-[1180px] px-4 py-16 sm:px-6 lg:py-24">
          <div className="grid gap-8 md:grid-cols-3">
            {[
              { kind: "cards", tab: "VOCABULARY · TOPIC 1", title: vocab.title, body: vocab.body, meta: [["●", "UZ · RU"], ["DATE", date]] },
              { kind: "keys", tab: "TYPING · ESSAY", title: "Typing essays", body: null, meta: [["●", "WPM"], ["DATE", date]] },
              { kind: "library", tab: "LIBRARY · SHELF A", title: "Library", body: null, meta: [["●", "BOOKS"], ["DATE", date]] },
            ].map((c) => (
              <div key={c.kind}>
                <Frame kind={c.kind} tab={c.tab} meta={c.meta as [string, string][]} tone="dark" fill={c.kind === "keys" ? 1.05 : c.kind === "library" ? 0.72 : 0.86} className="aspect-[4/3] w-full" />
                <div className="mt-4 font-display text-[19px] font-extrabold">{c.title}</div>
                {c.body ? <p className="mt-1 text-[14.5px] leading-relaxed text-white/75">{c.body}</p> : null}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
