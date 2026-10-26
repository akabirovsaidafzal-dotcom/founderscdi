import Link from "next/link";
import { ArrowLeft, Newspaper } from "lucide-react";
import { CoverImage } from "./cover-image";
import { fmtNewsDate, type NewsItem } from "@/lib/news";

/* News list and article, styled after the "Hot news" page of foundersenglishschool.uz. */

export function NewsHeading({ compact }: { compact?: boolean }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <h1 className={compact ? "font-display text-[32px] font-extrabold leading-none tracking-[-0.02em] sm:text-[40px]" : "font-display text-[44px] font-extrabold leading-none tracking-[-0.03em] sm:text-[60px]"}>
        Hot <span className="inline-block rounded-md bg-red px-2.5 pb-1 text-[#fff]">news</span>
      </h1>
      <p className="max-w-[260px] text-[14.5px] leading-relaxed text-muted">The latest from our school: events, milestones and results.</p>
    </div>
  );
}

export function NewsGrid({ items, base }: { items: NewsItem[]; base: string }) {
  if (!items.length)
    return (
      <div className="mt-10 rounded-3xl border border-dashed border-line-2 px-6 py-14 text-center text-muted">
        <Newspaper className="mx-auto mb-3 h-7 w-7" />
        No news yet.
      </div>
    );
  return (
    <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((n, i) => (
        <Link key={n.id} href={`${base}/${n.slug}`} className="group flex flex-col overflow-hidden rounded-3xl border border-line bg-card shadow-xs transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-card">
          {n.coverUrl ? (
            <CoverImage src={n.coverUrl} blur={n.coverBlur ?? undefined} sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px" className="aspect-[16/10] w-full" priority={i < 3} />
          ) : (
            <div className="grid aspect-[16/10] place-items-center bg-[linear-gradient(135deg,#1f2023,#3a3b40)] text-[#fff]/70">
              <Newspaper className="h-9 w-9" />
            </div>
          )}
          <div className="flex flex-1 flex-col p-5">
            <time className="text-[12.5px] font-medium text-muted">{fmtNewsDate(n.publishedAt)}</time>
            <h2 className="mt-1.5 font-display text-[18px] font-extrabold leading-snug transition-colors group-hover:text-red">{n.title}</h2>
            {n.summary ? <p className="mt-2 line-clamp-3 text-[14px] leading-relaxed text-muted">{n.summary}</p> : null}
          </div>
        </Link>
      ))}
    </div>
  );
}

export function NewsArticle({ n, back }: { n: NewsItem; back: string }) {
  return (
    <article className="mx-auto max-w-[860px]">
      <Link href={back} className="inline-flex items-center gap-2 text-[14px] font-semibold text-ink-2 transition hover:text-red">
        <ArrowLeft size={16} /> All news
      </Link>
      <time className="mt-8 block text-[13px] font-medium text-muted">{fmtNewsDate(n.publishedAt)}</time>
      <h1 className="mt-2 font-display text-[32px] font-extrabold leading-[1.08] tracking-[-0.02em] sm:text-[46px]">{n.title}</h1>
      {n.coverUrl ? <CoverImage src={n.coverUrl} blur={n.coverBlur ?? undefined} sizes="(max-width: 900px) 100vw, 860px" className="mt-8 aspect-[16/9] w-full rounded-3xl" priority /> : null}
      <div className="mx-auto mt-8 max-w-[680px] space-y-4 text-[17px] leading-[1.75] text-ink-2">
        {n.body
          .split(/\n\s*\n/)
          .filter((p) => p.trim())
          .map((p, i) => (
            <p key={i} className="whitespace-pre-line">
              {p.trim()}
            </p>
          ))}
      </div>
    </article>
  );
}
