import { redirect } from "next/navigation";
import { SessionGuard } from "@/components/session-guard";
import { currentSid, requireUser } from "@/lib/auth";
import { TabGate } from "@/components/tab-lock";
import { activePlan } from "@/lib/plan";
import { Wizard } from "./wizard";

export const metadata = { title: "Build your plan" };

export default async function Onboarding({ searchParams }: { searchParams: Promise<{ welcome?: string; redo?: string }> }) {
  const u = await requireUser(["student"]);
  const sp = await searchParams;
  if (u.onboarded && !sp.redo && (await activePlan(u.id))) redirect("/student");
  return (
    <TabGate sid={await currentSid()} loginHref="/login">
      <Wizard name={u.fullName.split(" ")[0]} studentId={sp.welcome ?? (sp.redo ? null : u.publicId)} isRedo={Boolean(sp.redo)} />
      <SessionGuard />
    </TabGate>
  );
}
