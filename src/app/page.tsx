/* eslint-disable @next/next/no-img-element */
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Gift, Phone, Sparkles, Timer } from "lucide-react";
import { getUser, homeFor } from "@/lib/auth";
import { fmtPoints, seatGoal } from "@/lib/points";
import { listNews, type NewsItem } from "@/lib/news";
import { NewsGrid } from "@/components/news";
import { ThemeToggle } from "@/components/theme-toggle";
import { FREE } from "@/lib/tier";
import { buttonClass } from "@/components/ui";
import { LandingBoot } from "@/components/landing/boot";
import { HeroDemo } from "@/components/landing/hero-demo";
import { Strip } from "@/components/landing/stats";
import { SeatJourney } from "@/components/landing/seat-journey";
import { Skills } from "@/components/landing/skills";
import { today } from "@/components/landing/frame";
import { Eyebrow, Title } from "@/components/landing/heading";
import { JetBrains_Mono } from "next/font/google";
import { World } from "@/components/landing/world";
import { Pricing, type TariffRow } from "@/components/landing/pricing";
import "./landing.css";

// mono micro-labels only (frame tabs, timers, dates); self-hosted by next/font, not preloaded so it never competes with LCP
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["500"], variable: "--font-mono-l", display: "swap", preload: false });

export const metadata = { title: { absolute: "Founders CDI — prepare for IELTS, win a free seat" } };

/*
 * The landing page. Every section is server HTML in its finished state (readable with JS off and with
 * reduced motion); <LandingBoot /> loads the motion runtime (components/landing/runtime) after the page
 * has loaded, so motion never delays the first paint. Copy, prices, limits and links are unchanged.
 */
export default async function Home() {
  const [u, goal, news] = await Promise.all([getUser(), seatGoal(), listNews(3).catch(() => [])]);
  // the landing page always shows; signed-in visitors get a shortcut to their dashboard
  const home = u ? (u.role === "student" && !u.onboarded ? "/onboarding" : homeFor(u.role)) : null;

  return (
    // data-portal: the page follows day / night like the rest of the site
    <main data-portal="landing" className={`landing ${mono.variable} min-h-svh overflow-x-clip bg-paper text-ink`}>
      {/* without JS, everything that would animate in is simply shown */}
      <noscript>
        <style>{`.landing [data-row]{opacity:1!important;transform:none!important}.landing .l-news li{opacity:1!important;transform:none!important}`}</style>
      </noscript>
      <div data-l-progress className="l-progress" aria-hidden />
      <LandingBoot />
      <Nav home={home} />
      <Hero goal={goal} />
      <Strip goal={goal} />
      <Features />
      <Seat goal={goal} />
      <World points={["Checkpoints from your own study plan", "Mastered, completed and needs-practice at a glance", "Your next step always highlighted, with one Continue button"]} />
      <Tariffs />
      {news.length ? <LatestNews items={news} /> : null}
      <Final />
      <Footer />
    </main>
  );
}

function Nav({ home }: { home: string | null }) {
  return (
    <header data-l-header className="l-header">
      <div className="l-header-bg" aria-hidden />
      <div className="l-header-row relative mx-auto flex h-16 max-w-[1240px] items-center gap-2 px-4 sm:gap-4 sm:px-6 lg:gap-6">
        <Link href="/" className="l-header-logo flex items-center gap-2.5">
          <Image src="/brand/mark-red.png" alt="" width={26} height={28} priority />
          <span className="l-header-name whitespace-nowrap font-display text-[15px] font-extrabold tracking-[0.06em]">FOUNDERS CDI</span>
        </Link>
        <nav aria-label="Sections" className="hidden items-center gap-4 whitespace-nowrap text-[14px] font-medium text-white/80 md:flex lg:gap-6">
          <a href="#seat" className="l-nav hit-44 hover:text-white">Free seat</a>
          <a href="#features" className="l-nav hit-44 hover:text-white">Features</a>
          <a href="#world" className="l-nav hit-44 hover:text-white">Learning world</a>
          <a href="#tariffs" className="l-nav hit-44 hover:text-white">Tariffs</a>
          <Link href="/news" className="l-nav hit-44 hover:text-white">News</Link>
        </nav>
        {/* exam-screen stamp: a running test clock and today's date (decorative) */}
        <span className="l-mono ml-auto hidden items-center gap-3 text-[11.5px] tracking-[0.06em] text-white/70 xl:flex" aria-hidden>
          <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-red" /><span data-l-clock>60:00</span></span>
          <span>DATE {today()}</span>
        </span>
        <div className="ml-auto flex items-center gap-2 xl:ml-4">
          <span className="l-theme"><ThemeToggle /></span>
          {home ? (
            <Link href={home} className={buttonClass("primary", "sm")}>Open my dashboard</Link>
          ) : (
            <>
              <Link href="/login" className="hit-44 inline-flex h-8 items-center whitespace-nowrap rounded-lg px-2 text-[13px] sm:px-3 font-semibold text-white/85 transition-colors hover:bg-white/10 hover:text-white">Sign in</Link>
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
    <section className="l-hero relative overflow-clip pt-16">
      <div className="l-hero-glow" aria-hidden />
      <div className="l-grid-lines" aria-hidden />
      <div className="relative mx-auto grid max-w-[1240px] grid-cols-[minmax(0,1fr)] items-center gap-14 px-4 pb-28 pt-12 sm:px-6 lg:min-h-[min(calc(100svh-7rem),820px)] lg:grid-cols-[minmax(0,1.28fr)_minmax(0,1fr)] lg:pb-32 lg:pt-28">
        <div className="l-hero-copy">
          <span className="l-rise inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-[12.5px] font-semibold text-white/90">
            <Gift size={14} className="text-red" aria-hidden /> {fmtPoints(goal)} IELTSPoints = a free official IELTS seat
          </span>
          <h1 className="mt-5 font-display text-[clamp(28px,calc(10.4vw-4px),60px)] font-extrabold uppercase leading-[0.96] tracking-[-0.035em] lg:text-[clamp(46px,4.95vw,72px)]">
            <span className="l-line whitespace-nowrap">
              <span>Prepare for IELTS.</span>
            </span>
            <span className="l-line l-line-u whitespace-nowrap">
              <span className="relative text-red">
                Win a free seat.
                <svg className="l-underline pointer-events-none absolute -bottom-[0.14em] left-0 h-[0.22em] w-full overflow-visible" viewBox="0 0 300 14" preserveAspectRatio="none" aria-hidden>
                  <path d="M3 9 C 60 3, 120 12, 180 6 S 270 4, 297 8" fill="none" stroke="#ed1515" strokeWidth="5" strokeLinecap="round" pathLength={1} />
                </svg>
              </span>
            </span>
          </h1>
          <p className="l-rise l-rise-2 mt-7 max-w-[35rem] text-pretty text-[17px] leading-relaxed text-white/80 lg:text-[19px]">
            Every test, drill and essay you finish earns IELTSPoints. Collect {fmtPoints(goal)} and Founders pays for your official IELTS exam.
          </p>
          <div className="l-rise l-rise-3 mt-7 flex flex-wrap gap-3">
            <Link href="/login?tab=register" className={buttonClass("primary", "lg", "l-cta h-12 px-6 shadow-[0_12px_32px_-12px_rgb(237_21_21/0.8)]")}>
              Create free account <ArrowRight size={17} className="l-arrow" aria-hidden />
            </Link>
            <Link href="/login" className="btn inline-flex h-12 items-center justify-center rounded-lg border border-white/25 px-6 text-[15px] font-semibold text-white hover:border-white/50 hover:bg-white/10">
              I have an account
            </Link>
          </div>
          <div className="l-rise l-rise-4 mt-6 flex items-center gap-3 text-[13px] text-white/75">
            <span className="flex -space-x-2">
              <img src="/world/avatar-boy-head.webp" alt="" width={32} height={32} className="h-8 w-8 rounded-full border-2 border-void bg-white/10 object-cover object-top" />
              <img src="/world/avatar-girl-head.webp" alt="" width={32} height={32} className="h-8 w-8 rounded-full border-2 border-void bg-white/10 object-cover object-top" />
            </span>
            Made by Founders English School, Tashkent
          </div>
        </div>
        <HeroDemo goal={goal} />
      </div>
    </section>
  );
}

const SEAT_STEPS = [
  { n: "01", title: "Practise", body: "Full tests, single parts, drills, essays and vocabulary — on the real CDI screen." },
  { n: "02", title: "Earn IELTSPoints", body: "Points for every finished test, plan task, improved score and Sunday mock." },
  { n: "03", title: "Sit IELTS for free", body: "Reach the free-seat goal and Founders books and pays for your official exam." },
];

function Seat({ goal }: { goal: number }) {
  return (
    <section id="seat" className="scroll-mt-16">
      <SeatJourney steps={SEAT_STEPS} goal={goal}>
        <div className="max-w-2xl">
          <Eyebrow>The free seat</Eyebrow>
          <Title className="l-title-md">The more you practise, the less you pay.</Title>
          <p data-r="" className="mt-5 max-w-lg text-[17px] leading-relaxed text-ink-2">Points are added automatically, and your dashboard always shows how close you are.</p>
        </div>
      </SeatJourney>
    </section>
  );
}

const FEATURES = [
  { title: "Exact CDI interface", body: "Timer, highlighting, notes, flags and full screen — the same screen as the real computer test." },
  { title: "Analysis you can read", body: "Green, yellow and red answers, with the exact sentence in the passage that proves the key." },
  { title: "A plan for your weak spots", body: "Tell us your target and the question types you struggle with. Every task says why it’s there." },
  { title: "Writing checked in minutes", body: "Band scores for all four criteria, the sentences to fix, and what to work on next." },
  { title: "Vocabulary that sticks", body: "20 IELTS topics with pronunciation, Uzbek and Russian translations and words in context." },
  { title: "Listening with real audio", body: "Every section and question type, with transcripts that show where each answer is spoken." },
];

function Features() {
  const [cdi, analysis, plan, writing, vocab, listening] = FEATURES;
  return <Skills intro={[cdi, plan]} listening={listening} reading={analysis} writing={writing} vocab={vocab} />;
}

function Tariffs() {
  const rows: TariffRow[] = [
    ["Full tests per section", "All", "All"],
    ["Exam mocks", `${FREE.mocks}`, "All"],
    ["Vocabulary topics", `${FREE.vocab}`, "All 20"],
    ["Typing essays", `${FREE.typing}`, "All"],
    ["Library items of each kind", `${FREE.library}`, "All"],
    ["Analysis, plan, drills, Learning world", "Yes", "Yes"],
  ];
  return (
    <section id="tariffs" className="mx-auto max-w-[1240px] scroll-mt-16 px-4 py-20 sm:px-6 lg:py-32">
      <div>
        <Eyebrow>Tariffs</Eyebrow>
        <Title>Start free. Open everything with VIP.</Title>
      </div>
      <Pricing rows={rows} />
    </section>
  );
}

function LatestNews({ items }: { items: NewsItem[] }) {
  return (
    <section id="news" className="mx-auto max-w-[1240px] scroll-mt-16 px-4 pb-20 sm:px-6 lg:pb-32">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Eyebrow>News</Eyebrow>
          <Title>
            Hot <span className="inline-block rounded-md bg-red px-2 pb-0.5 text-[#fff]">news</span> from the school
          </Title>
        </div>
        <Link href="/news" className={buttonClass("outline", "md", "l-cta")}>
          All news <ArrowRight size={16} className="l-arrow" aria-hidden />
        </Link>
      </div>
      <div className="l-news" data-l-news data-in="">
        <NewsGrid items={items} base="/news" />
        <span data-read-pill className="l-read-pill invisible grid h-16 w-16 place-items-center rounded-full bg-red text-[13px] font-bold text-white shadow-[0_12px_30px_-10px_rgb(237_21_21/0.8)]" aria-hidden>
          Read
        </span>
      </div>
    </section>
  );
}

function Final() {
  return (
    <section className="px-4 pb-16 sm:px-6" data-l-final>
      <div className="l-final relative mx-auto max-w-[1240px] overflow-clip rounded-[2rem] bg-void px-6 py-16 text-white ring-1 ring-white/10 sm:px-12 lg:py-28">
        <div className="l-final-glow" aria-hidden />
        <div className="relative grid items-end gap-10 lg:grid-cols-[1fr_auto]">
          <div>
            <h2 data-r="title" className="max-w-[16ch] font-display text-[clamp(34px,6vw,76px)] font-extrabold leading-[1.02] tracking-[-0.035em]">
              Your free IELTS seat starts with one test.
            </h2>
            <p className="mt-5 flex items-center gap-2 text-[16px] text-white/80">
              <Timer size={17} className="text-red" aria-hidden /> Free account, no card needed.
            </p>
          </div>
          <div className="relative grid w-full place-items-center py-6 max-lg:place-items-start lg:h-40 lg:w-64 lg:py-0">
            <Link href="/login?tab=register" data-magnet className="relative z-10 inline-flex h-14 items-center gap-2 rounded-full bg-red px-9 text-[17px] font-bold text-white shadow-[0_16px_40px_-12px_rgb(237_21_21/0.9)] transition-colors hover:bg-red-deep active:bg-red-deep">
              <Sparkles size={18} aria-hidden /> Start free
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-4 px-4 py-8 text-[13px] text-ink-2 sm:px-6">
        <div className="flex items-center gap-2.5">
          <Image src="/brand/mark-red.png" alt="" width={20} height={22} />
          Founders English School · Tashkent
        </div>
        <div className="flex flex-wrap items-center gap-5">
          <a href="tel:+998712050333" className="flex items-center gap-1.5 whitespace-nowrap hover:text-ink">
            <Phone size={14} aria-hidden /> +998 71 205 03 33
          </a>
          <Link href="/privacy" className="hover:text-ink">Privacy Policy</Link>
          <Link href="/login" className="font-semibold text-ink">Sign in</Link>
        </div>
      </div>
    </footer>
  );
}
