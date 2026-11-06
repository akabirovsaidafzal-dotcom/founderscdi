"use client";

import { useState, useTransition } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui";
import { syncSchoolNews } from "./actions";

const VIA: Record<string, string> = { admin: "by an admin", cron: "automatically", deploy: "on deploy" };

function when(iso: string) {
  return new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tashkent" });
}

/** Syncs posts from foundersenglishschool.uz: adds new ones, updates changed ones, keeps posts edited here. Also runs daily and on every deploy. */
export function ImportSchoolNews({ last }: { last: { at: string; via: string } | null }) {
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
            if (!r.ok) return setMsg({ ok: false, text: r.error });
            const parts = [r.added && `${r.added} new`, r.updated && `${r.updated} updated`, r.kept && `${r.kept} kept as edited here`].filter(Boolean);
            setMsg({ ok: true, text: parts.length ? `${parts.join(" · ")}.` : "Up to date with the school website." });
          })
        }
      >
        {pending ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />} Sync from school site
      </Button>
      {msg ? (
        <span className={`text-[13px] font-semibold ${msg.ok ? "text-ok" : "text-bad"}`}>{msg.text}</span>
      ) : last ? (
        <span className="text-[13px] text-muted">
          Last synced {when(last.at)} {VIA[last.via] ?? ""} · runs daily and on every deploy
        </span>
      ) : null}
    </div>
  );
}
