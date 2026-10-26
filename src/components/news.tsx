import Link from "next/link";
import { ArrowLeft, Newspaper } from "lucide-react";
import { CoverImage } from "./cover-image";
import { LineReveal, Rise, RiseIn, SplitTitle } from "./news-motion";
import { fmtNewsDate, type NewsItem } from "@/lib/news";

/* News list and article: the same layout, type and motion as foundersenglishschool.uz/news. */

export function NewsHeading({ compact }: { compact?: boolean }) {
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
      <SplitTitle
        text="Hot news"
        highlight="news"
        className={compact ? "font-display text-[clamp(2.4rem,4.6vw,3.6rem)] font-extrabold leading-none tracking-[-0.04em]" : "font-display text-[clamp(2.9rem,6.4vw,5.6rem)] font-extrabold leading-none tracking-[-0.04em]"}
      />
      <LineReveal lines={["The latest from our school:", "events, milestones and results."]} className="max-w-[300px] text-[clamp(1rem,1.3vw,1.24rem)] leading-[1.55] text-ink-2" />
    </div>
  );
}

export function NewsGrid({ items, base }: { items: NewsItem[]; base: string }) {
  if (!items.length)
    return (
      <div className="mt-14 rounded-[1.4rem] border border-dashed border-line-2 px-6 py-14 text-center text-muted">
        <Newspaper className="mx-auto mb-3 h-7 w-7" />
        No news yet.
      </div>
    );
  return (
    <ul className="mt-14 grid gap-5 sm:mt-16 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((n, i) => (
        <RiseIn key={n.id} index={i}>
          <Link
            href={`${base}/${n.slug}`}
            className="group/card relative flex h-full w-full flex-col overflow-hidden rounded-[1.4rem] bg-card shadow-[0_30px_60px_-40px_rgba(31,32,35,0.35)] ring-1 ring-ink/[0.06] transition-[box-shadow,transform] duration-500 ease-[cubic-bezier(.22,1,.36,1)] hover:-translate-y-1 hover:shadow-[0_40px_70px_-36px_rgba(31,32,35,0.45)]"
          >
            <div className="relative aspect-[16/10] overflow-hidden bg-paper-2">
              {n.coverUrl ? (
                <CoverImage src={n.coverUrl} blur={n.coverBlur ?? undefined} sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px" className="size-full [&_img]:transition-transform [&_img]:duration-700 [&_img]:ease-[cubic-bezier(.22,1,.36,1)] group-hover/card:[&_img]:scale-[1.04]" priority={i < 3} />
              ) : (
                <div className="grid size-full place-items-center bg-[linear-gradient(135deg,#1f2023,#3a3b40)] text-[#fff]/70">
                  <Newspaper className="h-9 w-9" />
                </div>
              )}
              {/* the picture fades into the card */}
              <span className="pointer-events-none absolute inset-x-0 bottom-0 h-[34%] bg-[linear-gradient(to_bottom,rgb(255_255_255/0)_0%,rgb(255_255_255/0.28)_30%,rgb(255_255_255/0.7)_62%,rgb(255_255_255/0.93)_84%,var(--card)_100%)]" />
            </div>
            <div className="relative -mt-5 flex flex-1 flex-col gap-2 p-5 pt-0 sm:p-6 sm:pt-0">
              <time className="text-[0.86rem] font-medium text-muted">{fmtNewsDate(n.publishedAt)}</time>
              <h3 className="line-clamp-3 font-display text-[1.15rem] font-bold leading-tight tracking-tight text-ink transition-colors duration-300 group-hover/card:text-red sm:text-[1.25rem]">{n.title}</h3>
              {n.summary ? <p className="line-clamp-2 text-[0.94rem] leading-snug text-ink-2">{n.summary}</p> : null}
            </div>
          </Link>
        </RiseIn>
      ))}
    </ul>
  );
}

export function NewsArticle({ n, back }: { n: NewsItem; back: string }) {
  return (
    <article className="mx-auto max-w-[860px]">
      <Rise>
        <Link href={back} className="group inline-flex items-center gap-2 text-[14px] font-semibold text-ink-2 transition-colors hover:text-red">
          <ArrowLeft size={16} className="transition-transform duration-300 group-hover:-translate-x-1" /> All news
        </Link>
      </Rise>
      <Rise delay={0.05}>
        <time className="mt-8 block text-[0.9rem] font-medium text-muted">{fmtNewsDate(n.publishedAt)}</time>
      </Rise>
      <SplitTitle text={n.title} className="mt-2 font-display text-[clamp(2rem,4.6vw,3.25rem)] font-extrabold leading-[1.06] tracking-[-0.03em]" />
      {n.coverUrl ? (
        <Rise delay={0.35}>
          <CoverImage src={n.coverUrl} blur={n.coverBlur ?? undefined} sizes="(max-width: 900px) 100vw, 860px" className="mt-8 aspect-[16/9] w-full rounded-[1.4rem]" priority />
        </Rise>
      ) : null}
      <Rise delay={0.45} className="mx-auto mt-10 max-w-[680px] space-y-4 text-[1.08rem] leading-[1.75] text-ink-2">
        {n.body
          .split(/\n\s*\n/)
          .filter((p) => p.trim())
          .map((p, i) => (
            <p key={i} className="whitespace-pre-line">
              {p.trim()}
            </p>
          ))}
      </Rise>
    </article>
  );
}
