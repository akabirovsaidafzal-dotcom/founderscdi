"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui";
import { checkWritingNow, reassessWriting, testAi } from "./actions";
import { AiChecking } from "./ai-checking";

export function CheckWritingNow({ attemptId, essay, task, mode = "check" }: { attemptId: string; essay?: string; task?: 1 | 2; mode?: "check" | "reassess" }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="mt-3 flex flex-wrap items-center gap-3">
      <Button
        size="sm"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const r = mode === "reassess" ? await reassessWriting(attemptId) : await checkWritingNow(attemptId);
            if (r.ok) router.refresh();
            else setError(r.error ?? "The check didn’t work. Try again.");
          })
        }
      >
        <Sparkles size={15} /> {pending ? "Checking…" : mode === "reassess" ? "Reassess with AI" : "Check with AI now"}
      </Button>
      {error ? <span className="text-[13px] font-semibold text-bad">{error}</span> : null}
      <AiChecking open={pending} essay={essay} task={task} />
    </div>
  );
}

export function TestAiButton() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await testAi();
            setMsg(r.ok ? { ok: true, text: `Working — ${r.provider}, model ${r.model}.` } : { ok: false, text: r.error });
          })
        }
      >
        {pending ? "Testing…" : "Test AI connection"}
      </Button>
      {msg ? <span className={`text-[13px] font-semibold ${msg.ok ? "text-ok" : "text-bad"}`}>{msg.text}</span> : null}
    </div>
  );
}
