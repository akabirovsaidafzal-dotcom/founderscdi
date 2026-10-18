import { redirect } from "next/navigation";
import { getUser, homeFor } from "@/lib/auth";
import { RoleChooser } from "./role-chooser";

export const metadata = { title: "Staff sign-in" };

export default async function StaffPage() {
  const u = await getUser();
  if (u && u.role !== "student") redirect(homeFor(u.role));
  return <RoleChooser />;
}
