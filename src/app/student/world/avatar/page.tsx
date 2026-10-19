import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { eq } from "drizzle-orm";
import { PageHeader } from "@/components/ui";
import { CharacterPicker } from "@/components/world/character-picker";
import { normalizeCharacter } from "@/components/world/avatar";

export const metadata = { title: "Your character" };

export default async function AvatarPage() {
  const u = await requireUser(["student"]);
  const db = await getDb();
  const [row] = await db.select({ meta: schema.users.meta }).from(schema.users).where(eq(schema.users.id, u.id));
  const saved = normalizeCharacter((row?.meta as Record<string, unknown> | null)?.avatar);
  return (
    <div>
      <PageHeader eyebrow="Learning world" title={saved ? "Your character" : "Choose your character"} subtitle="Pick who travels across the Founders island with you." />
      <CharacterPicker initial={saved} />
    </div>
  );
}
