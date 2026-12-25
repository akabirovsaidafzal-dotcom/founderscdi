import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Phone, Sparkles, Timer } from "lucide-react";
import { getUser, homeFor } from "@/lib/auth";
import { seatGoal } from "@/lib/points";
import { listNews, type NewsItem } from "@/lib/news";
import { NewsGrid } from "@/components/news";
import { ThemeToggle } from "@/components/theme-toggle";
import { FREE } from "@/lib/tier";
import { buttonClass } from "@/components/ui";
import { LandingBoot } from "@/components/landing/boot";
import { Hero } from "@/components/landing/hero";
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
