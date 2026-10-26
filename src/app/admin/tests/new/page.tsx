import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { ClassicEditor } from "../classic/editor";

export const metadata = { title: "New test" };

const TYPES = { reading: "READING", listening: "LISTENING", writing: "WRITING", speaking: "SPEAKING" } as const;
const DURATION = { READING: 60, LISTENING: 30, WRITING: 60, SPEAKING: 15 } as const;

export default async function NewTestPage({ searchParams }: { searchParams: Promise<{ skill?: string }> }) {
  await requireUser(["admin", "content_manager"]);
  const type = TYPES[(await searchParams).skill as keyof typeof TYPES] ?? "READING";
  return (
    <div>
      <PageHeader eyebrow="Test bank" title="New test" />
      <ClassicEditor blob={Boolean(process.env.BLOB_READ_WRITE_TOKEN)} initial={{ title: "", type, duration: DURATION[type], description: "", ...(type === "READING" ? { passages: [{ id: "passage-1", title: "", content: "" }] } : {}), questions: [] }} />
    </div>
  );
}
