"use client";

import { useActionState } from "react";
import { changePassword } from "@/app/student/profile/actions";
import { Button, Card, CardHeader, Field, Input } from "@/components/ui";

export function PasswordForm({ minLength = 6 }: { minLength?: number }) {
  const [s, action, pending] = useActionState(changePassword, undefined);
  return (
    <Card>
      <CardHeader title="Password" />
      <form action={action} className="grid gap-4 p-5 sm:grid-cols-2">
        <Field label="Current password">
          <Input name="current" type="password" autoComplete="current-password" required />
        </Field>
        <Field label="New password">
          <Input name="next" type="password" autoComplete="new-password" required minLength={minLength} />
        </Field>
        <div className="flex items-center gap-3 sm:col-span-2">
          <Button disabled={pending} variant="dark">
            Change password
          </Button>
          {s?.error ? <span className="text-[13px] text-bad">{s.error}</span> : s?.ok ? <span className="text-[13px] text-ok">{s.ok}</span> : null}
        </div>
      </form>
    </Card>
  );
}

export function WeakPasswordBanner({ href }: { href: string }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-bad-line bg-bad-bg px-4 py-3 text-[13.5px] text-bad">
      <span>
        <b>You’re using the default password.</b> Change it now — anyone who knows the default could sign in as you.
      </span>
      <a href={href} className="hit-44 rounded-lg bg-red px-3 py-1.5 text-[13px] font-semibold text-white">
        Change password
      </a>
    </div>
  );
}
