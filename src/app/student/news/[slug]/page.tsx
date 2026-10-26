import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getNews } from "@/lib/news";
import { NewsArticle } from "@/components/news";

export default async function StudentNewsArticle({ params }: { params: Promise<{ slug: string }> }) {
  await requireUser(["student"]);
  const n = await getNews((await params).slug);
  if (!n) notFound();
  return <NewsArticle n={n} back="/student/news" />;
}
