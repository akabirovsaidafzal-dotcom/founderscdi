import { redirect } from "next/navigation";
import { currentSid, loginFor, requireUser } from "@/lib/auth";
import { TabGate } from "@/components/tab-lock";
import { balance } from "@/lib/points";
import { recentNotifications } from "@/lib/notifications";
import { finalizeExpired } from "@/lib/attempts";
import { Shell, type NavItem } from "@/components/shell";
import { signOut } from "../(auth)/actions";

const NAV: NavItem[] = [
  { href: "/student", label: "Dashboard", icon: "LayoutDashboard" },
  { href: "/student/plan", label: "My plan", icon: "CalendarCheck" },
  { href: "/student/world", label: "Learning world", icon: "Map" },
  { href: "/student/tests", label: "Tests", icon: "ClipboardList", section: "Practice" },
  { href: "/student/mocks", label: "Exam mocks", icon: "CalendarClock", section: "Practice" },
  { href: "/student/history", label: "History of tests", icon: "History", section: "Practice" },
  { href: "/student/progress", label: "Progress tracker", icon: "TrendingUp", section: "Practice" },
  { href: "/student/vocabulary", label: "Vocabulary", icon: "BookA", section: "Skills" },
  { href: "/student/typing", label: "Typing practice", icon: "Keyboard", section: "Skills" },
  { href: "/student/library", label: "Library", icon: "Library", section: "Skills" },
  { href: "/student/register", label: "Sunday mock", icon: "Armchair", section: "Founders" },
  { href: "/student/rewards", label: "Rewards", icon: "Gift", section: "Founders" },
  { href: "/student/profile", label: "Profile", icon: "UserRound", section: "Founders" },
];

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const u = await requireUser(["student"]);
  if (!u.onboarded) redirect("/onboarding");
  await finalizeExpired(u.id);
  const [points, notifications] = await Promise.all([balance(u.id), recentNotifications(u.id)]);
  const sid = await currentSid();
  return (
    <TabGate sid={sid} loginHref={loginFor(u.role)}>
    <Shell nav={NAV} user={{ name: u.fullName, publicId: u.publicId }} roleLabel="Student" points={points} notifications={notifications} signOut={signOut}>
      {children}
    </Shell>
    </TabGate>
  );
}
