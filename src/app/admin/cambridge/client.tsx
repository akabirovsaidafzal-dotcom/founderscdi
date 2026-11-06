"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileUp, Loader2, Plus, Trash2, TriangleAlert } from "lucide-react";
import { uploadFile } from "@/components/upload-button";
import { Card, Notice, buttonClass, cx, inputClass } from "@/components/ui";
import { parsePages } from "@/lib/cambridge-plan";
import { publishBook, publishCambridge, removeCambridge, unpublishCambridge } from "./actions";

type Skill = "listening" | "reading" | "writing";
type Row = { key: number; test: number; skill: Skill; pages: string; keys: string; state: "idle" | "busy" | "done" | "error"; note?: string; id?: string };
const SKILLS: Skill[] = ["listening", "reading", "writing"];
const range = (p: number[]) => {
  if (!p.length) return "";
  const out: string[] = [];
  let a = p[0];
  for (let i = 1; i <= p.length; i++) if (p[i] !== p[i - 1] + 1) (out.push(a === p[i - 1] ? `${a}` : `${a}-${p[i - 1]}`), (a = p[i]));
  return out.join(", ");
};

/** Upload → find the papers → convert each one into a draft. */
export function BookImporter({ suggestedBook, blob, ai }: { suggestedBook: number; blob: boolean; ai: boolean }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [book, setBook] = useState(suggestedBook);
  const [url, setUrl] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [pages, setPages] = useState(0);
  const [scanned, setScanned] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const seq = useRef(1);

  async function choose(f: File) {
    setErr(null);
    setRows([]);
    setUrl(null);
    setName(f.name);
    try {
      setBusy("Uploading… 0%");
      const u = await uploadFile(f, blob, (p) => setBusy(`Uploading… ${p}%`));
      setBusy("Finding the tests in the book…");
      const r = await fetch("/api/admin/cambridge", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "plan", url: u }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? "The PDF couldn't be read.");
      setUrl(u);
      setPages(d.pages);
      setScanned(d.scanned);
      const plan = (d.plan as { test: number; skill: Skill; from: number; to: number; keys: number[] }[]).map((p) => ({
        key: seq.current++,
        test: p.test,
        skill: p.skill,
        pages: p.from === p.to ? `${p.from}` : `${p.from}-${p.to}`,
        keys: range(p.keys),
        state: "idle" as const,
      }));
      setRows(plan.length ? plan : [{ key: seq.current++, test: 1, skill: "listening", pages: "", keys: "", state: "idle" }]);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(null);
    }
  }

  const patch = (key: number, p: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...p } : r)));

  async function convert(r: Row) {
    if (!url) return;
    const p = parsePages(r.pages, pages);
    if (!p.length) return patch(r.key, { state: "error", note: "Enter the pages of this paper." });
    patch(r.key, { state: "busy", note: undefined });
    try {
      const res = await fetch("/api/admin/cambridge", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "convert", url, book, test: r.test, skill: r.skill, pages: p, keys: r.skill === "writing" ? [] : parsePages(r.keys, pages) }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "Conversion failed");
      patch(r.key, { state: "done", id: d.id, note: `${d.questions} questions${d.errors ? ` · ${d.errors} to fix` : ""}` });
    } catch (e) {
      patch(r.key, { state: "error", note: e instanceof Error ? e.message : "Conversion failed" });
    }
  }

  async function convertAll() {
    for (const r of rows) if (r.state !== "done") await convert(r);
    router.refresh();
  }

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="text-[12.5px] font-semibold text-ink-2">Book</span>
          <div className="flex items-center gap-2">
            <span className="text-[14px] font-semibold text-muted">Cambridge</span>
            <input type="number" min={1} max={99} value={book} onChange={(e) => setBook(Number(e.target.value) || suggestedBook)} className={cx(inputClass, "w-20")} />
          </div>
        </label>
        <button type="button" disabled={!!busy} onClick={() => fileRef.current?.click()} className={buttonClass("dark", "md")}>
          {busy ? <Loader2 size={15} className="animate-spin" /> : <FileUp size={15} />}
          {busy ?? (name ? "Choose another PDF" : "Upload book or test (PDF)")}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) choose(f);
            e.target.value = "";
          }}
        />
        {name && !busy ? <span className="pb-3 text-[13px] text-muted">{name} · {pages} pages</span> : null}
      </div>
      {err ? <p className="mt-3 text-[13px] font-medium text-bad">{err}</p> : null}
      {!ai ? (
        <Notice tone="amber" className="mt-4" title="AI conversion is off">
          Without an AI key PDFs can’t be converted automatically. You can still build each paper in the Classic editor.
        </Notice>
      ) : null}

      {url ? (
        <div className="mt-5">
          {scanned ? (
            <Notice tone="blue" className="mb-4" title="Scanned book">
              This PDF has no text layer, so the AI reads the page images. Type the pages of each paper (as numbered in the PDF viewer) and the answer-key pages.
            </Notice>
          ) : (
            <p className="mb-3 text-[13px] text-muted">Found these papers. Check the page numbers, then convert. Speaking is skipped.</p>
          )}
          <div className="overflow-x-auto thin-scroll">
            <table className="w-full min-w-[720px] text-[13.5px]">
              <thead>
                <tr className="text-left text-[11.5px] font-semibold uppercase tracking-wide text-muted">
                  <th className="pb-2 pr-3 font-semibold">Test</th>
                  <th className="pb-2 pr-3 font-semibold">Paper</th>
                  <th className="pb-2 pr-3 font-semibold">Pages</th>
                  <th className="pb-2 pr-3 font-semibold">Answer-key pages</th>
                  <th className="pb-2 font-semibold" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.key} className="border-t border-line/70">
                    <td className="py-2 pr-3">
                      <input type="number" min={1} max={8} value={r.test} onChange={(e) => patch(r.key, { test: Number(e.target.value) || 1, state: "idle" })} className={cx(inputClass, "h-9 w-16")} />
                    </td>
                    <td className="py-2 pr-3">
                      <select value={r.skill} onChange={(e) => patch(r.key, { skill: e.target.value as Skill, state: "idle" })} className={cx(inputClass, "h-9 w-32")}>
                        {SKILLS.map((s) => (
                          <option key={s} value={s}>
                            {s[0].toUpperCase() + s.slice(1)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2 pr-3">
                      <input value={r.pages} placeholder="e.g. 11-16" onChange={(e) => patch(r.key, { pages: e.target.value, state: "idle" })} className={cx(inputClass, "h-9 w-32")} />
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        value={r.skill === "writing" ? "" : r.keys}
                        disabled={r.skill === "writing"}
                        placeholder={r.skill === "writing" ? "No key" : "e.g. 118"}
                        onChange={(e) => patch(r.key, { keys: e.target.value, state: "idle" })}
                        className={cx(inputClass, "h-9 w-32")}
                      />
                    </td>
                    <td className="py-2">
                      <div className="flex items-center justify-end gap-2">
                        {r.state === "busy" ? <Loader2 size={15} className="animate-spin text-muted" /> : null}
                        {r.state === "done" ? <CheckCircle2 size={15} className="text-ok" /> : null}
                        {r.state === "error" ? <TriangleAlert size={15} className="text-bad" /> : null}
                        {r.note ? <span className={cx("max-w-[260px] truncate text-[12px]", r.state === "error" ? "text-bad" : "text-muted")} title={r.note}>{r.note}</span> : null}
                        {r.id ? (
                          <a href={`/admin/tests/${r.id}/classic`} className="text-[12.5px] font-semibold text-red-600 hover:underline">
                            Review
                          </a>
                        ) : null}
                        <button type="button" disabled={r.state === "busy" || !ai} onClick={() => convert(r).then(() => router.refresh())} className={buttonClass("outline", "sm")}>
                          Convert
                        </button>
                        <button type="button" aria-label="Remove row" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-paper-2 hover:text-ink">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setRows((rs) => [...rs, { key: seq.current++, test: rs.at(-1)?.test ?? 1, skill: "listening", pages: "", keys: "", state: "idle" }])}
              className={buttonClass("ghost", "sm")}
            >
              <Plus size={14} /> Add paper
            </button>
            <button type="button" disabled={!ai || rows.some((r) => r.state === "busy")} onClick={convertAll} className={buttonClass("primary", "sm")}>
              Convert all
            </button>
            <span className="text-[12px] text-muted">Converted papers are saved as drafts. Add the Listening audio and Writing Task 1 pictures in the editor.</span>
          </div>
        </div>
      ) : null}
    </Card>
  );
}

export function BookActions({ book }: { book: number }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <div className="flex items-center gap-3">
      {msg ? <span className={cx("max-w-[420px] text-[12.5px]", msg.ok ? "text-ok" : "text-bad")}>{msg.text}</span> : null}
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await publishBook(book);
            setMsg(r.ok ? { ok: true, text: r.message ?? "Published." } : { ok: false, text: r.error });
          })
        }
        className={buttonClass("outline", "sm")}
      >
        {pending ? <Loader2 size={14} className="animate-spin" /> : null} Publish all ready papers
      </button>
    </div>
  );
}

export function RowActions({ id, live, hasDraft }: { id: string; live: boolean; hasDraft: boolean }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      setErr(null);
      const r = await fn();
      if (!r.ok) setErr(r.error ?? "Failed");
    });
  return (
    <>
      {err ? <span className="max-w-[240px] truncate text-[12px] text-bad" title={err}>{err}</span> : null}
      {!live || hasDraft ? (
        <button type="button" disabled={pending} onClick={() => run(() => publishCambridge(id))} className="rounded-lg bg-ink px-2.5 py-1 text-[12.5px] font-semibold text-white hover:bg-ink/85 disabled:opacity-60">
          {live ? "Publish changes" : "Publish"}
        </button>
      ) : (
        <button type="button" disabled={pending} onClick={() => run(() => unpublishCambridge(id))} className="rounded-lg border border-line-2 px-2.5 py-1 text-[12.5px] font-semibold hover:border-ink/40 disabled:opacity-60">
          Hide
        </button>
      )}
      {!live || hasDraft ? (
        <button
          type="button"
          disabled={pending}
          aria-label={live ? "Discard draft" : "Delete"}
          title={live ? "Discard draft" : "Delete"}
          onClick={() => {
            if (confirm(live ? "Discard the unpublished changes?" : "Delete this paper?")) run(() => removeCambridge(id));
          }}
          className="grid h-7 w-7 place-items-center rounded-lg text-muted hover:bg-paper-2 hover:text-bad"
        >
          <Trash2 size={14} />
        </button>
      ) : null}
    </>
  );
}
