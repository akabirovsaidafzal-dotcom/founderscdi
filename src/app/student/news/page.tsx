import { requireUser } from "@/lib/auth";
import { listNews } from "@/lib/news";
import { NewsGrid, NewsHeading } from "@/components/news";

export const metadata = { title: "News" };

export default async function StudentNews() {
  await requireUser(["student"]);
  const items = await listNews();
  return (
    <div>
      <NewsHeading compact />
      <NewsGrid items={items} base="/student/news" />
    </div>
  );
}
