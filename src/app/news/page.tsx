import { listNews } from "@/lib/news";
import { NewsGrid, NewsHeading } from "@/components/news";

export const metadata = { title: "News" };
export const revalidate = 300;

export default async function NewsPage() {
  const items = await listNews();
  return (
    <>
      <NewsHeading />
      <NewsGrid items={items} base="/news" />
    </>
  );
}
