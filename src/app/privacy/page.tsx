import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata = { title: "Privacy Policy" };

const UPDATED = "18 October 2026";

const SECTIONS: { title: string; body: React.ReactNode }[] = [
  {
    title: "Who we are",
    body: (
      <p>
        Founders CDI is the computer-delivered IELTS practice platform of <b>Founders English School</b> (Tashkent, Uzbekistan). This policy explains what personal data we collect
        on founderscdi.uz, why, and how we protect it. We process personal data in line with the Law of the Republic of Uzbekistan “On Personal Data”.
      </p>
    ),
  },
  {
    title: "What we collect",
    body: (
      <ul>
        <li>
          <b>Account details</b> — your full name, phone number, chosen teacher, Student ID and a password (stored only as a secure hash, never readable by anyone).
        </li>
        <li>
          <b>Learning data</b> — test answers, scores, writing essays, vocabulary and typing progress, your study plan and IELTSPoints.
        </li>
        <li>
          <b>Sunday mock registration</b> — the date you registered for, your seat, phone number and <b>Telegram username</b>.
        </li>
        <li>
          <b>Telegram chat</b> — if you press Start in our bot, we store the chat ID Telegram gives us so the bot can message you.
        </li>
        <li>
          <b>Technical data</b> — a sign-in cookie, the time of your last activity and a security log of sign-ins and important changes.
        </li>
      </ul>
    ),
  },
  {
    title: "Why we use it",
    body: (
      <ul>
        <li>to run your account, score your tests and build your personal plan and reports;</li>
        <li>to let your Founders teacher follow your progress and give feedback;</li>
        <li>
          to <b>confirm your Sunday mock seat</b>, send the registration list to the Founders team, and send you <b>reminders 2 days, 1 day, 12, 6 and 1 hour</b> before the mock;
        </li>
        <li>to keep the platform secure and fix problems.</li>
      </ul>
    ),
  },
  {
    title: "Who can see it",
    body: (
      <ul>
        <li>
          <b>You</b>, <b>your teacher</b> and <b>Founders administrators</b>. Content creators only see tests and learning materials, not students’ personal data.
        </li>
        <li>
          The <b>Founders registration team</b> receives your name, Student ID, phone, Telegram username and teacher when you register for a Sunday mock.
        </li>
        <li>
          Service providers that host the platform (Vercel, the database provider) and Telegram, only as needed to deliver the service.
        </li>
        <li>
          We <b>never sell</b> your data or share it for advertising.
        </li>
      </ul>
    ),
  },
  {
    title: "How long we keep it",
    body: (
      <p>
        We keep your account and results while you study with us, so your progress history stays complete. Sunday mock registrations are kept for 12 months. You can ask us to delete
        your account at any time; we then remove your personal data, except records we must keep by law.
      </p>
    ),
  },
  {
    title: "Your choices and rights",
    body: (
      <ul>
        <li>see and correct your details in your Profile;</li>
        <li>stop Telegram reminders at any time by blocking the bot or pressing “Stop”;</li>
        <li>ask for a copy of your data or for its deletion;</li>
        <li>withdraw your consent — this may mean we can’t register you for Sunday mocks.</li>
      </ul>
    ),
  },
  {
    title: "Security",
    body: (
      <p>
        Passwords are hashed, connections are encrypted (HTTPS), staff areas are separate and every staff sign-in is logged. Each browser tab must be signed in on its own, so an open
        tab never shows your account to someone else by accident.
      </p>
    ),
  },
  {
    title: "Contact",
    body: (
      <p>
        Questions or requests: Founders English School, Tashkent — <a href="tel:+998712050333">+998 71 205 03 33</a>, <a href="tel:+998712055333">+998 71 205 53 33</a>, or Telegram{" "}
        <a href="https://t.me/FOUNDERS_IELTS_REGISTRATION" target="_blank" rel="noreferrer">
          @FOUNDERS_IELTS_REGISTRATION
        </a>
        .
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <main className="min-h-dvh bg-paper">
      <header className="relative overflow-hidden bg-[#140607] px-5 pb-14 pt-8 text-white sm:px-8">
        <div className="pointer-events-none absolute -right-24 -top-32 h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle,rgba(237,21,21,0.4),transparent_65%)]" />
        <div className="relative mx-auto max-w-3xl">
          <div className="flex items-center justify-between">
            <Link href="/login" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-white/60 transition hover:text-white">
              <ArrowLeft size={15} /> Back
            </Link>
            <Image src="/brand/mark-white.png" alt="Founders" width={26} height={28} />
          </div>
          <div className="mt-10 text-[12px] font-bold uppercase tracking-[0.24em] text-[#ff6b63]">Founders CDI</div>
          <h1 className="mt-2 font-display text-[36px] font-extrabold leading-tight sm:text-[44px]">Privacy Policy</h1>
          <p className="mt-2 text-[14px] text-white/60">Last updated {UPDATED}</p>
        </div>
      </header>
      <div className="mx-auto -mt-8 max-w-3xl px-5 pb-16 sm:px-8">
        <div className="space-y-4">
          {SECTIONS.map((s, i) => (
            <section key={s.title} className="rise rounded-[20px] border border-line bg-card p-6 shadow-[0_1px_2px_rgb(31_32_35/0.04)] sm:p-7" style={{ animationDelay: `${i * 0.04}s` }}>
              <h2 className="flex items-center gap-3 font-display text-[19px] font-extrabold">
                <span className="grid h-7 w-7 place-items-center rounded-lg bg-red-50 text-[13px] text-red">{i + 1}</span>
                {s.title}
              </h2>
              <div className="prose-policy mt-3 text-[14.5px] leading-relaxed text-ink/80">{s.body}</div>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
