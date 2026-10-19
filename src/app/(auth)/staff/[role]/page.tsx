import { notFound } from "next/navigation";
import { currentSid, getUser, homeFor } from "@/lib/auth";
import { ResumeIfUnlocked } from "@/components/tab-lock";
import { StaffLogin, type Portal } from "../../login/staff-login";

const ROLES: Record<string, Portal> = { admin: "admin", teacher: "teacher", creator: "studio" };
const TITLES: Record<Portal, string> = { admin: "Admin sign-in", teacher: "Teacher sign-in", studio: "Creator sign-in" };

export async function generateMetadata({ params }: { params: Promise<{ role: string }> }) {
  const portal = ROLES[(await params).role];
  return { title: portal ? TITLES[portal] : "Sign in", robots: { index: false, follow: false } };
}

export default async function StaffRolePage({ params }: { params: Promise<{ role: string }> }) {
  const portal = ROLES[(await params).role];
  if (!portal) notFound();
  const u = await getUser();
  return (
    <>
      {u && u.role !== "student" ? <ResumeIfUnlocked sid={await currentSid()} to={homeFor(u.role)} /> : null}
      <StaffLogin portal={portal} showBack />
    </>
  );
}
