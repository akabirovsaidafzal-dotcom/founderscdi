import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { PageHeader } from "@/components/ui";
import { AvatarStudio } from "@/components/world/avatar-studio";
import { normalizeAvatar } from "@/components/world/avatar";

export const metadata = { title: "Your character" };

export default async function AvatarPage() {
  const u = await requireUser(["student"]);
  const db = await getDb();
  const [row] = await db.select({ meta: schema.users.meta }).from(schema.users).where(eq(schema.users.id, u.id));
  const saved = (row?.meta as Record<string, unknown> | null)?.avatar;
  return (
    <div>
      <PageHeader eyebrow="Learning world" title={saved ? "Edit your character" : "Create your character"} subtitle="Pick a preset or build your own — it takes under a minute. You can skip this and change it later." />
      <AvatarStudio initial={saved ? normalizeAvatar(saved) : null} firstTime={!saved} />
    </div>
  );
}
