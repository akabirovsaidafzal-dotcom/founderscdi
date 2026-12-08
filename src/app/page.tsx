import { SmoothScroll } from "@/components/smooth-scroll";
/* eslint-disable @next/next/no-img-element */
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BarChart3, BookA, CalendarCheck, Check, Crown, Gift, Headphones, Ticket, Map, Minus, MonitorCheck, PenLine, Phone, Sparkles, Timer } from "lucide-react";
import { getUser, homeFor } from "@/lib/auth";
import { fmtPoints, seatGoal } from "@/lib/points";
import { listNews, type NewsItem } from "@/lib/news";
import { NewsGrid } from "@/components/news";
import { FREE } from "@/lib/tier";
import { buttonClass, cx } from "@/components/ui";

export const metadata = { title: { absolute: "Founders CDI — prepare for IELTS, win a free seat" } };

export default async function Home() {
  const [u, goal, news] = await Promise.all([getUser(), seatGoal(), listNews(3).catch(() => [])]);
  // the landing page always shows; signed-in visitors get a shortcut to their dashboard
  const home = u ? (u.role === "student" && !u.onboarded ? "/onboarding" : homeFor(u.role)) : null;

  return (
    <main className="landing min-h-svh overflow-x-clip bg-paper text-ink">
      <SmoothScroll />
      <Nav home={home} />
      <Hero goal={goal} />
      <Strip goal={goal} />
      <Seat />
      <Features />
      <World />
      <Tariffs />
      {news.length ? <LatestNews items={news} /> : null}
      <Final />
      <Footer />
    </main>
  );
}

function Nav({ home }: { home: string | null }) {
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-paper/95">
      <div className="mx-auto flex h-16 max-w-[1180px] items-center gap-6 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <Image src="/brand/mark-red.png" alt="" width={26} height={28} priority />
          <span className="font-display text-[15px] font-extrabold tracking-[0.06em]">FOUNDERS CDI</span>
        </Link>
        <nav className="hidden items-center gap-6 text-[14px] font-medium text-ink-2 md:flex">
          <a href="#seat" className="hit-44 hover:text-ink">Free seat</a>
          <a href="#features" className="hit-44 hover:text-ink">Features</a>
          <a href="#world" className="hit-44 hover:text-ink">Learning world</a>
          <a href="#tariffs" className="hit-44 hover:text-ink">Tariffs</a>
          <Link href="/news" className="hit-44 hover:text-ink">News</Link>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {home ? (
            <Link href={home} className={buttonClass("primary", "sm")}>Open my dashboard</Link>
          ) : (
            <>
              <Link href="/login" className={buttonClass("ghost", "sm")}>Sign in</Link>
              <Link href="/login?tab=register" className={buttonClass("primary", "sm")}>Start free</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

function Hero({ goal }: { goal: number }) {
  return (
    <section className="relative">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[560px] bg-[radial-gradient(60%_60%_at_70%_20%,rgb(237_21_21/0.10),transparent_70%)]" />
      <div className="relative mx-auto grid max-w-[1180px] items-center gap-12 px-4 pb-16 pt-12 sm:px-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:pb-24 lg:pt-20">
        <div className="fade-in">
          <span className="inline-flex items-center gap-2 rounded-full border border-line bg-card px-3 py-1 text-[12.5px] font-semibold text-ink-2 shadow-xs">
            <Gift size={14} className="text-red" /> {fmtPoints(goal)} IELTSPoints = a free official IELTS seat
          </span>
          <h1 className="mt-5 font-display text-[clamp(28px,calc(10.4vw-4px),60px)] font-extrabold uppercase leading-[0.98] tracking-[-0.025em] lg:text-[clamp(40px,calc(5.3vw-6px),58px)]">
            <span className="block whitespace-nowrap">Prepare for IELTS.</span>
            <span className="block whitespace-nowrap text-red">Win a free seat.</span>
          </h1>
          <p className="mt-5 max-w-lg text-[17px] leading-relaxed text-ink-2">
            Every test, drill and essay you finish earns IELTSPoints. Collect {fmtPoints(goal)} and Founders pays for your official IELTS exam.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/login?tab=register" className={buttonClass("primary", "lg")}>
              Create free account <ArrowRight size={17} />
            </Link>
            <Link href="/login" className={buttonClass("outline", "lg")}>I have an account</Link>
          </div>
          <div className="mt-6 flex items-center gap-3 text-[13px] text-muted">
            <span className="flex -space-x-2">
              <img src="/world/avatar-boy-head.webp" alt="" width={30} height={30} className="h-8 w-8 rounded-full border-2 border-paper bg-paper-2 object-cover object-top" />
              <img src="/world/avatar-girl-head.webp" alt="" width={30} height={30} className="h-8 w-8 rounded-full border-2 border-paper bg-paper-2 object-cover object-top" />
            </span>
            Made by Founders English School, Tashkent
          </div>
        </div>
        <div className="relative">
          <ExamCard />
          <SeatTicket goal={goal} />
        </div>
      </div>
    </section>
  );
}

/** The free-seat goal as a boarding-pass style card, overlapping the exam screen on wider screens. */
function SeatTicket({ goal }: { goal: number }) {
  return (
    <div className="stage-in relative z-20 mx-auto mt-4 flex w-full max-w-[340px] items-center gap-4 rounded-2xl border border-line bg-card p-4 shadow-pop sm:absolute sm:-bottom-12 sm:-left-6 sm:mt-0 sm:w-[300px] lg:-left-10" style={{ animationDelay: ".25s" }}>
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-red text-white">
        <Ticket size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[12.5px] font-semibold text-muted">Free IELTS seat</span>
          <span className="tabular text-[12.5px] font-bold">
            {fmtPoints(Math.round(goal * 0.82))} <span className="font-medium text-muted">/ {fmtPoints(goal)}</span>
          </span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-paper-2">
          <div className="grow-x h-full w-[82%] origin-left rounded-full bg-red" />
        </div>
      </div>
    </div>
  );
}

/** A static picture of the exam screen, built in HTML so it's crisp and weighs nothing. */
function ExamCard() {
  return (
    <div className="stage-in relative mx-auto w-full max-w-[520px]">
      <img src="/login/01-headphones.webp" alt="" className="float-y pointer-events-none absolute -left-8 -top-24 z-10 hidden w-24 sm:block" style={{ ["--rot" as string]: "-10deg" }} />
      <img src="/login/03-pen.webp" alt="" className="float-y pointer-events-none absolute -bottom-10 -right-6 z-10 hidden w-24 sm:block" style={{ ["--rot" as string]: "8deg", animationDelay: ".6s" }} />
      <div className="overflow-hidden rounded-3xl border border-line bg-card shadow-pop">
        <div className="flex items-center gap-3 border-b border-line px-4 py-3">
          <Image src="/brand/mark-red.png" alt="" width={18} height={20} />
          <span className="text-[12.5px] font-bold tracking-wide">READING · PASSAGE 1</span>
          <span className="tabular ml-auto rounded-md bg-paper-2 px-2 py-1 text-[13px] font-bold">52:07</span>
        </div>
        <div className="grid gap-0 sm:grid-cols-2">
          <div className="border-b border-line p-4 text-[13px] leading-relaxed text-ink-2 sm:border-b-0 sm:border-r">
            <div className="font-display text-[15px] font-bold text-ink">The Story of Tea</div>
            <p className="mt-2">
              According to Chinese tradition, <mark className="ev rounded px-0.5">tea was discovered in 2737 BC</mark> when leaves blew into the emperor’s water.
            </p>
            <p className="mt-2">For centuries it was valued for its <mark className="ev-wrong rounded px-0.5">healing powers</mark>.</p>
          </div>
          <div className="space-y-2.5 p-4 text-[13px]">
            <Q n={1} text="Tea was first drunk in China." state="ok" answer="TRUE" />
            <Q n={2} text="Monks disliked tea." state="bad" answer="NOT GIVEN" given="FALSE" />
            <Q n={3} text="Tea was used as medicine." state="skip" answer="TRUE" />
          </div>
        </div>
      </div>
    </div>
  );
}

function Q({ n, text, state, answer, given }: { n: number; text: string; state: "ok" | "bad" | "skip"; answer: string; given?: string }) {
  const tone = { ok: "border-ok-line bg-ok-bg", bad: "border-bad-line bg-bad-bg", skip: "border-skip-line bg-skip-bg" }[state];
  const label = { ok: "Correct", bad: "Wrong", skip: "Not answered" }[state];
  return (
    <div className={cx("rounded-xl border px-3 py-2", tone)}>
      <div className="flex items-start gap-2">
        <span className="tabular grid h-5 w-5 shrink-0 place-items-center rounded border border-ink/20 bg-card text-[11px] font-bold">{n}</span>
        <span className="font-medium">{text}</span>
      </div>
      <div className="mt-1 pl-7 text-[11.5px] font-semibold">
        <span className={state === "ok" ? "text-ok" : state === "bad" ? "text-bad" : "text-skip"}>{label}</span>
        {given ? <span className="text-ink-2"> · you: <s>{given}</s></span> : null}
        <span className="text-ink-2"> · key: {answer}</span>
      </div>
    </div>
  );
}

function Strip({ goal }: { goal: number }) {
  return (
    <section className="border-y border-line bg-card">
      <div className="mx-auto grid max-w-[1180px] grid-cols-2 gap-y-6 px-4 py-8 sm:px-6 md:grid-cols-4">
        {[
          ["60+", "real IELTS tests"],
          ["L · R · W", "full sections or one part"],
          ["Every Sunday", "offline CDI mock"],
          [`${fmtPoints(goal)} pts`, "= a free official IELTS seat"],
        ].map(([n, l]) => (
          <div key={l} className="px-2">
            <div className="font-display text-[26px] font-extrabold tracking-[-0.02em]">{n}</div>
            <div className="text-[13.5px] text-muted">{l}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

const SEAT_STEPS = [
  { n: "01", title: "Practise", body: "Full tests, single parts, drills, essays and vocabulary — on the real CDI screen." },
  { n: "02", title: "Earn IELTSPoints", body: "Points for every finished test, plan task, improved score and Sunday mock." },
  { n: "03", title: "Sit IELTS for free", body: "Reach the free-seat goal and Founders books and pays for your official exam." },
];

function Seat() {
  return (
    <section id="seat" className="mx-auto max-w-[1180px] scroll-mt-20 px-4 pt-16 sm:px-6 lg:pt-24">
      <div className="max-w-2xl">
        <div className="text-[12px] font-semibold uppercase tracking-[0.14em] text-red">The free seat</div>
        <h2 className="mt-2 font-display text-[32px] font-extrabold leading-tight tracking-[-0.02em] sm:text-[40px]">The more you practise, the less you pay.</h2>
        <p className="mt-3 text-[16px] leading-relaxed text-muted">Points are added automatically, and your dashboard always shows how close you are.</p>
      </div>
      <ol className="mt-10 grid gap-4 md:grid-cols-3">
        {SEAT_STEPS.map((s, i) => (
          <li key={s.n} className={cx("relative rounded-2xl border p-6", i === 2 ? "border-red bg-red text-white" : "border-line bg-card shadow-xs")}>
            <div className={cx("tabular font-display text-[13px] font-extrabold tracking-[0.1em]", i === 2 ? "text-white/70" : "text-red")}>{s.n}</div>
            <div className="mt-3 font-display text-[20px] font-extrabold">{s.title}</div>
            <p className={cx("mt-1.5 text-[14px] leading-relaxed", i === 2 ? "text-white/80" : "text-muted")}>{s.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

const FEATURES = [
  { icon: MonitorCheck, title: "Exact CDI interface", body: "Timer, highlighting, notes, flags and full screen — the same screen as the real computer test." },
  { icon: BarChart3, title: "Analysis you can read", body: "Green, yellow and red answers, with the exact sentence in the passage that proves the key." },
  { icon: CalendarCheck, title: "A plan for your weak spots", body: "Tell us your target and the question types you struggle with. Every task says why it’s there." },
  { icon: PenLine, title: "Writing checked in minutes", body: "Band scores for all four criteria, the sentences to fix, and what to work on next." },
  { icon: BookA, title: "Vocabulary that sticks", body: "20 IELTS topics with pronunciation, Uzbek and Russian translations and words in context." },
  { icon: Headphones, title: "Listening with real audio", body: "Every section and question type, with transcripts that show where each answer is spoken." },
];

function Features() {
  return (
    <section id="features" className="mx-auto max-w-[1180px] scroll-mt-20 px-4 py-16 sm:px-6 lg:py-24">
      <div className="max-w-2xl">
        <div className="text-[12px] font-semibold uppercase tracking-[0.14em] text-red">Why students choose it</div>
        <h2 className="mt-2 font-display text-[32px] font-extrabold leading-tight tracking-[-0.02em] sm:text-[40px]">Everything between you and your target band.</h2>
      </div>
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f) => (
          <div key={f.title} className="lift rounded-2xl border border-line bg-card p-6 shadow-xs">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-ink text-white">
              <f.icon size={20} />
            </span>
            <div className="mt-4 font-display text-[18px] font-extrabold">{f.title}</div>
            <p className="mt-1.5 text-[14px] leading-relaxed text-muted">{f.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function World() {
  return (
    <section id="world" className="scroll-mt-16 bg-ink text-white">
      <div className="mx-auto grid max-w-[1180px] items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:py-24">
        <div>
          <div className="text-[12px] font-semibold uppercase tracking-[0.14em] text-red">Learning world</div>
          <h2 className="mt-2 font-display text-[32px] font-extrabold leading-tight tracking-[-0.02em] sm:text-[40px]">Your progress is a journey across one island.</h2>
          <p className="mt-4 max-w-md text-[16px] leading-relaxed text-white/65">Reading jungle, Listening coast and Writing peaks, with Vocabulary, Typing and the Library on the way. Your character moves only when you finish real tasks, and the summit is your IELTS result.</p>
          <ul className="mt-6 space-y-2 text-[14.5px] text-white/80">
            {["Checkpoints from your own study plan", "Mastered, completed and needs-practice at a glance", "Your next step always highlighted, with one Continue button"].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <Map size={15} className="text-red" /> {t}
              </li>
            ))}
          </ul>
        </div>
        <div className="relative">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(closest-side,rgb(237_21_21/0.25),transparent)]" />
          <Image src="/world/grand-island-800.webp" alt="The Founders learning world island" width={800} height={566} sizes="(max-width: 1024px) 100vw, 640px" className="relative h-auto w-full" />
          <img src="/world/avatar-girl.webp" alt="" className="float-y absolute bottom-[18%] left-[38%] w-[7%] min-w-8" style={{ ["--rot" as string]: "0deg" }} />
        </div>
      </div>
    </section>
  );
}

function Tariffs() {
  const rows: [string, string, string][] = [
    ["Full tests per section", `${FREE.tests}`, "All"],
    ["Exam mocks", `${FREE.mocks}`, "All"],
    ["Vocabulary topics", `${FREE.vocab}`, "All 20"],
    ["Typing essays", `${FREE.typing}`, "All"],
    ["Library items of each kind", `${FREE.library}`, "All"],
    ["Analysis, plan, drills, Learning world", "Yes", "Yes"],
  ];
  return (
    <section id="tariffs" className="mx-auto max-w-[1180px] scroll-mt-20 px-4 py-16 sm:px-6 lg:py-24">
      <div className="max-w-2xl">
        <div className="text-[12px] font-semibold uppercase tracking-[0.14em] text-red">Tariffs</div>
        <h2 className="mt-2 font-display text-[32px] font-extrabold leading-tight tracking-[-0.02em] sm:text-[40px]">Start free. Open everything with VIP.</h2>
      </div>
      <div className="mt-10 grid gap-4 md:grid-cols-2">
        {[
          { name: "Standard", note: "Free for everyone", vip: false, col: 1 },
          { name: "VIP", note: "No limits", vip: true, col: 2 },
        ].map((p) => (
          <div key={p.name} className={cx("rounded-3xl border p-7", p.vip ? "border-ink bg-ink text-white shadow-pop" : "border-line bg-card shadow-xs")}>
            <div className="flex items-center gap-2 font-display text-[22px] font-extrabold">
              {p.vip ? <Crown size={20} className="text-red" /> : null} {p.name}
            </div>
            <div className={cx("text-[13.5px]", p.vip ? "text-white/60" : "text-muted")}>{p.note}</div>
            <ul className="mt-6 space-y-3 text-[14px]">
              {rows.map((r) => (
                <li key={r[0]} className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2">
                    {r[p.col] === "Yes" || r[p.col].startsWith("All") ? <Check size={15} className={p.vip ? "text-red" : "text-ok"} /> : <Minus size={15} className="text-muted" />}
                    {r[0]}
                  </span>
                  <b>{r[p.col]}</b>
                </li>
              ))}
            </ul>
            <Link href="/login?tab=register" className={buttonClass(p.vip ? "primary" : "outline", "md", "mt-7 w-full")}>
              {p.vip ? "Start free, upgrade any time" : "Create free account"}
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}

function LatestNews({ items }: { items: NewsItem[] }) {
  return (
    <section id="news" className="mx-auto max-w-[1180px] scroll-mt-20 px-4 pb-16 sm:px-6 lg:pb-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[12px] font-semibold uppercase tracking-[0.14em] text-red">News</div>
          <h2 className="mt-2 font-display text-[32px] font-extrabold leading-tight tracking-[-0.02em] sm:text-[40px]">
            Hot <span className="inline-block rounded-md bg-red px-2 pb-0.5 text-[#fff]">news</span> from the school
          </h2>
        </div>
        <Link href="/news" className={buttonClass("outline", "md")}>
          All news <ArrowRight size={16} />
        </Link>
      </div>
      <NewsGrid items={items} base="/news" />
    </section>
  );
}

function Final() {
  return (
    <section className="px-4 pb-16 sm:px-6">
      <div className="relative mx-auto max-w-[1180px] overflow-hidden rounded-3xl bg-red px-6 py-12 text-white sm:px-12">
        <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgb(255_255_255/0.18),transparent_65%)]" />
        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div>
            <h2 className="font-display text-[28px] font-extrabold leading-tight sm:text-[34px]">Your free IELTS seat starts with one test.</h2>
            <p className="mt-1 flex items-center gap-2 text-[15px] text-white/80">
              <Timer size={16} /> Free account, no card needed.
            </p>
          </div>
          <Link href="/login?tab=register" className="inline-flex h-12 items-center gap-2 rounded-lg bg-white px-6 text-[15px] font-bold text-ink transition hover:bg-paper active:scale-[0.98]">
            <Sparkles size={17} className="text-red" /> Start free
          </Link>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-4 px-4 py-8 text-[13px] text-muted sm:px-6">
        <div className="flex items-center gap-2.5">
          <Image src="/brand/mark-red.png" alt="" width={20} height={22} />
          Founders English School · Tashkent
        </div>
        <div className="flex flex-wrap items-center gap-5">
          <a href="tel:+998712050333" className="flex items-center gap-1.5 whitespace-nowrap hover:text-ink">
            <Phone size={14} /> +998 71 205 03 33
          </a>
          <Link href="/privacy" className="hover:text-ink">Privacy Policy</Link>
          <Link href="/login" className="font-semibold text-ink">Sign in</Link>
        </div>
      </div>
    </footer>
  );
}
