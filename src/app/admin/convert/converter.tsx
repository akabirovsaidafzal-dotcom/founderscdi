"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, CheckCircle2, Download, FileUp, Loader2, Sparkles } from "lucide-react";
import { Badge, Button, Card, CardHeader, cx } from "@/components/ui";

type Issue = { level: "error" | "warning"; where: string; message: string; fix: string };
type Result = { target: string; data: Record<string, unknown>; classic?: Record<string, unknown>; issues: Issue[]; method: "rules" | "ai"; ai: boolean; note?: string };

const TARGETS = [
  { id: "reading", label: "Reading test", group: "Test" },
  { id: "listening", label: "Listening test", group: "Test" },
  { id: "writing", label: "Writing test", group: "Test" },
  { id: "article", label: "Article", group: "Library" },
  { id: "podcast", label: "Podcast", group: "Library" },
  { id: "video", label: "Video", group: "Library" },
  { id: "essay", label: "Model essay", group: "Library" },
] as const;
const isTest = (t: string) => ["reading", "listening", "writing"].includes(t);

export function Converter({ ai }: { ai: boolean }) {
  const [target, setTarget] = useState<string>("reading");
  const [file, setFile] = useState<File | null>(null);
  const [useAi, setUseAi] = useState(ai);
  const [studyPack, setStudyPack] = useState(false);
  const [busy, setBusy] = useState<"convert" | "fix" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [res, setRes] = useState<Result | null>(null);

  async function call(init: RequestInit, kind: "convert" | "fix") {
    setBusy(kind);
    setError(null);
    try {
      const r = await fetch("/api/admin/convert", { method: "POST", ...init });
      const j = await r.json().catch(() => ({ error: "The server didn't answer. Try a smaller file." }));
      if (!r.ok) setError(j.error ?? "Conversion failed.");
      else setRes(j);
    } catch {
      setError("Network problem. Try again.");
    } finally {
      setBusy(null);
    }
  }

  const convert = () => {
    if (!file) return;
    const fd = new FormData();
    fd.set("file", file);
    fd.set("target", target);
    if (useAi) fd.set("ai", "on");
    if (useAi && studyPack && !isTest(target)) fd.set("studyPack", "on");
    call({ body: fd }, "convert");
  };
  const improve = () => res && call({ headers: { "content-type": "application/json" }, body: JSON.stringify({ target: res.target, data: res.data }) }, "fix");

  const download = () => {
    if (!res) return;
    const name = String(res.data.title ?? "converted").replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-") || "converted";
    const payload = isTest(res.target) ? (res.classic ?? res.data) : [res.data];
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `${name}.${isTest(res.target) ? "test" : "library"}.json` });
    a.click();
    URL.revokeObjectURL(url);
  };

  const errors = res?.issues.filter((i) => i.level === "error") ?? [];
  const warnings = res?.issues.filter((i) => i.level === "warning") ?? [];
  const summary = res ? describe(res) : null;

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <Card>
        <CardHeader title="1. Convert" />
        <div className="space-y-5 p-5">
          <div>
            <div className="mb-2 text-[13px] font-semibold text-ink-2">What is the file?</div>
            <div className="flex flex-wrap gap-1.5">
              {TARGETS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTarget(t.id)}
                  className={cx("h-8 rounded-lg border px-3 text-[13px] font-semibold transition", target === t.id ? "border-ink bg-ink text-white" : "border-line bg-card text-ink-2 hover:bg-paper")}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line-2 bg-paper/60 px-6 py-9 text-center transition hover:border-ink/40">
            <FileUp size={26} className="text-muted" />
            <span className="max-w-full truncate text-[14px] font-semibold">{file ? file.name : "Choose a PDF, Word, HTML or text file"}</span>
            <span className="text-[12px] text-muted">Up to 4 MB</span>
            <input
              type="file"
              accept=".pdf,.docx,.html,.htm,.txt,.md"
              className="hidden"
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setRes(null);
              }}
            />
          </label>

          <label className={cx("flex items-start gap-2.5 text-[13.5px]", !ai && "opacity-60")}>
            <input type="checkbox" checked={useAi && ai} disabled={!ai} onChange={(e) => setUseAi(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#ed1515]" />
            <span>
              <span className="font-semibold">Use AI</span>
              <span className="block text-[12.5px] text-muted">{ai ? "Reads the layout and copies your text exactly — nothing is added, reworded or left out." : "Available once the AI key is connected."}</span>
            </span>
          </label>
          {useAi && ai && !isTest(target) ? (
            <label className="flex items-start gap-2.5 text-[13.5px]">
              <input type="checkbox" checked={studyPack} onChange={(e) => setStudyPack(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#ed1515]" />
              <span>
                <span className="font-semibold">Also create a study pack</span>
                <span className="block text-[12.5px] text-muted">Optional quiz, vocabulary, key points and a writing task, kept separate from your text.</span>
              </span>
            </label>
          ) : null}

          {error ? <p className="rounded-lg bg-bad-bg px-3 py-2 text-[13px] text-bad">{error}</p> : null}
          <Button size="lg" className="w-full" disabled={!file || !!busy} onClick={convert}>
            {busy === "convert" ? <Loader2 size={16} className="animate-spin" /> : <FileUp size={16} />} {busy === "convert" ? "Converting…" : "Convert"}
          </Button>
        </div>
      </Card>

      <Card>
        <CardHeader title="2. Check and download" action={res ? <Badge tone={res.method === "ai" ? "dark" : "neutral"}>{res.method === "ai" ? "AI" : "Automatic"}</Badge> : null} />
        {!res ? (
          <p className="px-5 pb-5 text-[13.5px] text-muted">The result appears here.</p>
        ) : (
          <div className="space-y-4 p-5 pt-3">
            {res.note ? <p className="rounded-lg bg-skip-bg px-3 py-2 text-[13px] text-skip">{res.note}</p> : null}
            <div className="rounded-xl border border-line bg-paper px-4 py-3">
              <div className="font-display text-[16px] font-bold">{String(res.data.title ?? "Untitled")}</div>
              <div className="mt-0.5 text-[12.5px] text-muted">{summary}</div>
            </div>

            <div className={cx("flex items-center gap-2 rounded-lg px-3 py-2 text-[13px] font-semibold", errors.length ? "bg-bad-bg text-bad" : warnings.length ? "bg-skip-bg text-skip" : "bg-ok-bg text-ok")}>
              {errors.length ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />}
              {errors.length ? `${errors.length} problem${errors.length > 1 ? "s" : ""} to fix` : warnings.length ? `Ready · ${warnings.length} note${warnings.length > 1 ? "s" : ""}` : "Ready to import"}
            </div>
            {res.issues.length ? (
              <ul className="max-h-56 space-y-1.5 overflow-y-auto text-[12.5px] thin-scroll">
                {res.issues.slice(0, 40).map((i, k) => (
                  <li key={k} className="flex gap-2">
                    <span className={cx("mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full", i.level === "error" ? "bg-bad" : "bg-skip-line")} />
                    <span>
                      <b>{i.where}:</b> {i.message} <span className="text-muted">{i.fix}</span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}

            <div className="flex flex-wrap gap-2">
              <Button onClick={download}>
                <Download size={15} /> Download JSON
              </Button>
              {res.ai ? (
                <Button variant="outline" disabled={!!busy} onClick={improve}>
                  {busy === "fix" ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />} {busy === "fix" ? "Working…" : "Improve with AI"}
                </Button>
              ) : null}
            </div>
            <p className="text-[12.5px] text-muted">
              Then import it on{" "}
              <Link href={isTest(res.target) ? "/admin/tests/import" : "/admin/content"} className="font-semibold text-ink underline underline-offset-2">
                {isTest(res.target) ? "Import tests" : "Library → Import"}
              </Link>
              . Nothing is saved until you import.
            </p>
          </div>
        )}
      </Card>
    </div>
  );
}

function describe(r: Result) {
  const d = r.data as { parts?: { groups?: { questions?: unknown[] }[]; task?: unknown }[]; kind?: string; body?: string; extras?: { quiz?: unknown[]; vocab?: unknown[] } };
  if (isTest(r.target)) {
    const parts = d.parts ?? [];
    const qs = parts.reduce((n, p) => n + (p.groups ?? []).reduce((m, g) => m + (g.questions?.length ?? 0), 0), 0);
    return r.target === "writing" ? `${parts.length} task${parts.length === 1 ? "" : "s"}` : `${parts.length} part${parts.length === 1 ? "" : "s"} · ${qs} questions`;
  }
  const words = (d.body ?? "").split(/\s+/).filter(Boolean).length;
  return `${d.kind} · ${words} words · ${d.extras?.vocab?.length ?? 0} words to learn · ${d.extras?.quiz?.length ?? 0} quiz questions`;
}
