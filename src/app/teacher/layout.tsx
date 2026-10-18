import { requireUser } from "@/lib/auth";
import { recentNotifications } from "@/lib/notifications";
import { navFor, roleLabel } from "@/lib/staff";
import { finalizeExpired } from "@/lib/attempts";
import { Shell } from "@/components/shell";
import { signOut } from "../(auth)/actions";

export default async function TeacherLayout({ children }: { children: React.ReactNode }) {
  const u = await requireUser(["teacher", "admin"]);
  await finalizeExpired();
  const notifications = await recentNotifications(u.id);
  return (
    <Shell nav={navFor(u)} user={{ name: u.fullName, publicId: u.publicId }} roleLabel={roleLabel(u)} theme={u.role === "admin" ? "admin" : "teacher"} notifications={notifications} signOut={signOut}>
      {children}
    </Shell>
  );
}
