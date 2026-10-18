"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { FileUp, Loader2 } from "lucide-react";
import { Badge, Button, Card, CardHeader } from "@/components/ui";
import { importTests, type ImportResult } from "../actions";

export function ImportForm() {
  const [res, action, pending] = useActionState<ImportResult | undefined, FormData>(importTests, undefined);
  const [names, setNames] = useState<string[]>([]);
  return (
    <div className="space-y-5">
      <Card>
        <CardHeader title="Upload files" />
        <form action={action} className="space-y-4 p-5">
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line-2 bg-paper/60 px-6 py-10 text-center transition hover:border-ink/40">
            <FileUp size={28} className="text-muted" />
            <span className="text-[14px] font-semibold">{names.length ? `${names.length} file(s) selected` : "Choose .json, .csv or .xlsx files"}</span>
            <span className="max-w-md truncate text-[12px] text-muted">{names.slice(0, 4).join(", ")}{names.length > 4 ? "…" : ""}</span>
            <input type="file" name="files" multiple accept=".json,.csv,.xlsx" className="hidden" onChange={(e) => setNames([...(e.target.files ?? [])].map((f) => f.name))} />
          </label>
          <label className="flex items-center gap-2 text-[13.5px]">
            <input type="checkbox" name="publish" defaultChecked className="h-4 w-4 accent-[#ED1515]" /> Publish tests that pass validation (others stay as drafts)
          </label>
          <Button disabled={pending || !names.length} size="lg" className="w-full">
            {pending ? <Loader2 size={16} className="animate-spin" /> : null} {pending ? "Importing…" : "Import"}
          </Button>
        </form>
      </Card>
      {res ? (
        <Card>
          <CardHeader title={`Result: ${res.filter((r) => r.status === "published").length} published · ${res.filter((r) => r.status === "draft").length} drafts · ${res.filter((r) => r.status === "failed").length} failed`} />
          <div className="divide-y divide-line px-5 pb-3">
            {res.map((r, i) => (
              <div key={i} className="py-3 text-[13.5px]">
                <div className="flex items-center justify-between gap-3">
                  <span>
                    <b>{r.title}</b> <span className="text-muted">· {r.file}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <Badge tone={r.status === "published" ? "green" : r.status === "draft" ? "amber" : "red"}>{r.status}</Badge>
                    {r.id ? (
                      <Link href={`/admin/tests/${r.id}`} className="text-[12.5px] font-semibold text-red">
                        Open
                      </Link>
                    ) : null}
                  </span>
                </div>
                {r.issues.length ? (
                  <ul className="mt-1.5 space-y-0.5 text-[12.5px] text-muted">
                    {r.issues.slice(0, 6).map((x, k) => (
                      <li key={k}>• {x}</li>
                    ))}
                    {r.issues.length > 6 ? <li>… and {r.issues.length - 6} more</li> : null}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
        </Card>
      ) : null}
    </div>
  );
}
