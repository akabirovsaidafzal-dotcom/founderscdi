"use client";

import { useState, useTransition } from "react";
import { Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui";
import { syncSchoolNews } from "./actions";

/** Brings in posts from foundersenglishschool.uz that aren't here yet (posts already imported are left as edited). */
export function ImportSchoolNews() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await syncSchoolNews();
            setMsg(
              r.ok
                ? { ok: true, text: r.added ? `${r.added} new post${r.added === 1 ? "" : "s"} imported.` : "Everything from the school website is already here." }
                : { ok: false, text: r.error },
            );
          })
        }
      >
        {pending ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />} Import from foundersenglishschool.uz
      </Button>
      {msg ? <span className={`text-[13px] font-semibold ${msg.ok ? "text-ok" : "text-bad"}`}>{msg.text}</span> : null}
    </div>
  );
}
