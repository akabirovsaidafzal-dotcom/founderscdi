import { currentSid, loginFor, requireUser } from "@/lib/auth";
import { TabGate } from "@/components/tab-lock";
import { recentNotifications } from "@/lib/notifications";
import { navFor, roleLabel } from "@/lib/staff";
import { Shell } from "@/components/shell";
import { signOut } from "../(auth)/actions";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const u = await requireUser(["admin", "content_manager"]);
  const notifications = await recentNotifications(u.id);
  const sid = await currentSid();
  return (
    <TabGate sid={sid} loginHref={loginFor(u.role)}>
    <Shell nav={navFor(u)} user={{ name: u.fullName, publicId: u.publicId }} roleLabel={roleLabel(u)} theme={u.role === "content_manager" ? "studio" : "admin"} notifications={notifications} signOut={signOut}>
      {children}
    </Shell>
    </TabGate>
  );
}
