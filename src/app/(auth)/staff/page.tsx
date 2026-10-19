import { currentSid, getUser, homeFor } from "@/lib/auth";
import { ResumeIfUnlocked } from "@/components/tab-lock";
import { RoleChooser } from "./role-chooser";

export const metadata = { title: "Sign in", robots: { index: false, follow: false } };

export default async function StaffPage() {
  const u = await getUser();
  return (
    <>
      {u && u.role !== "student" ? <ResumeIfUnlocked sid={await currentSid()} to={homeFor(u.role)} /> : null}
      <RoleChooser />
    </>
  );
}
