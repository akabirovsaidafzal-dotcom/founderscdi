"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button, Card, CardHeader, Field, Input, Select } from "@/components/ui";
import { changePassword, changeTeacher, updateProfile, type FormState } from "./actions";

function Msg({ s }: { s: FormState }) {
  if (!s) return null;
  return <p className={s.error ? "text-[13px] text-red-600" : "text-[13px] font-medium text-green"}>{s.error ?? s.ok}</p>;
}

export function ProfileForms({ teachers, current }: { teachers: { id: string; name: string }[]; current: { teacherId: string | null; phone: string; examDate: string; targetBand: number } }) {
  const [t, tAction, tPending] = useActionState(changeTeacher, undefined);
  const [p, pAction, pPending] = useActionState(updateProfile, undefined);
  const [w, wAction, wPending] = useActionState(changePassword, undefined);
  return (
    <div className="space-y-5">
      <Card>
        <CardHeader title="My teacher" subtitle="Your plan, history and points stay." />
        <form action={tAction} className="flex flex-wrap items-end gap-3 p-5">
          <Field label="Teacher" className="min-w-[240px] flex-1">
            <Select name="teacherId" defaultValue={current.teacherId ?? ""}>
              <option value="">Choose a teacher</option>
              {teachers.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </Select>
          </Field>
          <Button disabled={tPending} variant="dark">
            Change teacher
          </Button>
          <div className="w-full">
            <Msg s={t} />
          </div>
        </form>
      </Card>
      <Card>
        <CardHeader title="Goal & contact" action={<Link href="/onboarding?redo=1" className="text-[13px] font-semibold text-red">Rebuild plan →</Link>} />
        <form action={pAction} className="grid gap-4 p-5 sm:grid-cols-3">
          <Field label="Phone">
            <Input name="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={25} placeholder="+998 90 123 45 67" defaultValue={current.phone} />
          </Field>
          <Field label="Exam date">
            <Input name="examDate" type="date" defaultValue={current.examDate} />
          </Field>
          <Field label="Target band">
            <Select name="targetBand" defaultValue={String(current.targetBand)}>
              {[5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9].map((b) => (
                <option key={b} value={b}>
                  {b.toFixed(1)}
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex items-center gap-3 sm:col-span-3">
            <Button disabled={pPending} variant="dark">
              Save
            </Button>
            <Msg s={p} />
          </div>
        </form>
      </Card>
      <Card>
        <CardHeader title="Password" />
        <form action={wAction} className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="Current password">
            <Input name="current" type="password" autoComplete="current-password" required />
          </Field>
          <Field label="New password">
            <Input name="next" type="password" autoComplete="new-password" required minLength={6} />
          </Field>
          <div className="flex items-center gap-3 sm:col-span-2">
            <Button disabled={wPending} variant="outline">
              Change password
            </Button>
            <Msg s={w} />
          </div>
        </form>
      </Card>
    </div>
  );
}
