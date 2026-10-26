import { SmoothScroll } from "@/components/smooth-scroll";
import Image from "next/image";
import Link from "next/link";
import { getUser, homeFor } from "@/lib/auth";
import { buttonClass } from "@/components/ui";

/** Public news pages share the landing page's look: light header, content, footer. */
export default async function NewsLayout({ children }: { children: React.ReactNode }) {
  const u = await getUser();
  const home = u ? (u.role === "student" && !u.onboarded ? "/onboarding" : homeFor(u.role)) : null;
  return (
    <main className="landing min-h-svh bg-paper text-ink">
      <SmoothScroll />
      <header className="sticky top-0 z-40 border-b border-line/70 bg-paper/95">
        <div className="mx-auto flex h-16 max-w-[1180px] items-center gap-6 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <Image src="/brand/mark-red.png" alt="" width={26} height={28} priority />
            <span className="font-display text-[15px] font-extrabold tracking-[0.06em]">FOUNDERS CDI</span>
          </Link>
          <nav className="hidden items-center gap-6 text-[14px] font-medium text-ink-2 md:flex">
            <Link href="/" className="hover:text-ink">Home</Link>
            <Link href="/news" className="text-ink">News</Link>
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
      <div className="mx-auto max-w-[1180px] px-4 py-12 sm:px-6 lg:py-16">{children}</div>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-4 px-4 py-8 text-[13px] text-muted sm:px-6">
          <span>Founders English School · Tashkent</span>
          <a href="https://foundersenglishschool.uz" target="_blank" rel="noopener noreferrer" className="hover:text-ink">foundersenglishschool.uz</a>
        </div>
      </footer>
    </main>
  );
}
