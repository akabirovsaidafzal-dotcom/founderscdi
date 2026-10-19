import { requireUser } from "@/lib/auth";
import { aiEnabled } from "@/lib/ai";
import { PageHeader } from "@/components/ui";
import { Converter } from "./converter";

export const metadata = { title: "File converter" };

export default async function ConvertPage() {
  await requireUser(["admin", "content_manager"]);
  return (
    <div>
      <PageHeader eyebrow="Content" title="File converter" subtitle="PDF, Word or HTML → a file the platform can import." />
      <Converter ai={aiEnabled()} />
    </div>
  );
}
