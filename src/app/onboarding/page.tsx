import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { activePlan } from "@/lib/plan";
import { Wizard } from "./wizard";

export const metadata = { title: "Build your plan" };

export default async function Onboarding({ searchParams }: { searchParams: Promise<{ welcome?: string; redo?: string }> }) {
  const u = await requireUser(["student"]);
  const sp = await searchParams;
  if (u.onboarded && !sp.redo && (await activePlan(u.id))) redirect("/student");
  return <Wizard name={u.fullName.split(" ")[0]} studentId={sp.welcome ?? (sp.redo ? null : u.publicId)} isRedo={Boolean(sp.redo)} />;
}
