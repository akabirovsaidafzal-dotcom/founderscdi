import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { PasswordForm } from "@/components/password-form";

export const metadata = { title: "Account" };

export default async function AccountPage() {
  const u = await requireUser(["teacher", "admin"]);
  return (
    <div className="max-w-2xl">
      <PageHeader title="Account" subtitle={`${u.fullName} · ${u.username ?? u.publicId}`} />
      <PasswordForm minLength={8} />
    </div>
  );
}
