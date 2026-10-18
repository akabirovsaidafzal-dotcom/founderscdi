import { notFound, redirect } from "next/navigation";
import { getUser, homeFor } from "@/lib/auth";
import { StaffLogin, type Portal } from "../../login/staff-login";

const ROLES: Record<string, Portal> = { admin: "admin", teacher: "teacher", creator: "studio" };
const TITLES: Record<Portal, string> = { admin: "Admin sign-in", teacher: "Teacher sign-in", studio: "Creator sign-in" };

export async function generateMetadata({ params }: { params: Promise<{ role: string }> }) {
  const portal = ROLES[(await params).role];
  return { title: portal ? TITLES[portal] : "Staff sign-in" };
}

export default async function StaffRolePage({ params }: { params: Promise<{ role: string }> }) {
  const portal = ROLES[(await params).role];
  if (!portal) notFound();
  const u = await getUser();
  if (u && u.role !== "student") redirect(homeFor(u.role));
  return <StaffLogin portal={portal} showBack />;
}
