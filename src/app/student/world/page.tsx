import Link from "next/link";
import { UserRound } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getJourney } from "@/lib/journey";
import { PageHeader } from "@/components/ui";
import { WorldMap } from "@/components/world/world-map";
import { CharacterBadge, DEFAULT_CHARACTER } from "@/components/world/avatar";

export const metadata = { title: "Learning world" };

export default async function WorldPage() {
  const u = await requireUser(["student"]);
  const journey = await getJourney(u.id);
  return (
    <div>
      <PageHeader
        eyebrow="Your journey"
        title="Founders Learning World"
        subtitle="One island, four skills. Your character moves forward only when you complete real tasks from your plan."
        action={
          <Link href="/student/world/avatar" className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-card pl-1.5 pr-3.5 text-[13.5px] font-semibold transition hover:border-ink/30">
            <span className="grid h-8 w-8 place-items-center overflow-hidden rounded-lg bg-paper-2">
              <CharacterBadge id={journey.avatar ?? DEFAULT_CHARACTER} size={32} />
            </span>
            <UserRound size={15} /> {journey.avatar ? "Change character" : "Choose your character"}
          </Link>
        }
      />
      <WorldMap journey={journey} studentId={u.id} />
    </div>
  );
}
