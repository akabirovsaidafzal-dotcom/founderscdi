import { notFound } from "next/navigation";
import { getNews } from "@/lib/news";
import { NewsArticle } from "@/components/news";

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const n = await getNews((await params).slug);
  return { title: n?.title ?? "News", description: n?.summary };
}

export default async function NewsArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const n = await getNews((await params).slug);
  if (!n) notFound();
  return <NewsArticle n={n} back="/news" />;
}
