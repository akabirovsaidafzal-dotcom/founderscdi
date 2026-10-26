"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Highlighter, StickyNote, Trash2, X } from "lucide-react";
import type { Annotation } from "@/lib/tests/types";

/*
 * Highlights & notes, stored as character offsets inside a container
 * (`data-annot="<target>"`). Offsets survive re-renders, autosave with the attempt,
 * and re-appear in the post-test review and the PDF.
 */

export type Layer = { start: number; end: number; className: string; title?: string; id?: string; qid?: string; label?: string };

type Ctx = {
  annotations: Annotation[];
  enabled: boolean;
  openNote: (id: string) => void;
};
const AnnotCtx = createContext<Ctx>({ annotations: [], enabled: false, openNote: () => {} });

/** Render `text` with highlight/note/extra layers merged into <mark> segments. */
export function AnnotText({ target, text, layers = [], className, as: Tag = "span" }: { target: string; text: string; layers?: Layer[]; className?: string; as?: "span" | "p" | "div" }) {
  const { annotations, openNote } = useContext(AnnotCtx);
  const all: Layer[] = useMemo(() => {
    const mine = annotations
      .filter((a) => a.target === target)
      .map((a) => ({ start: a.start, end: a.end, className: a.kind === "note" ? "hl hl-note" : "hl", title: a.note, id: a.kind === "note" ? a.id : undefined }));
    return [...layers, ...mine].filter((l) => l.end > l.start && l.start < text.length);
  }, [annotations, layers, target, text.length]);

  const segments = useMemo(() => {
    const cuts = new Set<number>([0, text.length]);
    for (const l of all) {
      cuts.add(Math.max(0, l.start));
      cuts.add(Math.min(text.length, l.end));
    }
    const pts = [...cuts].sort((a, b) => a - b);
    const out: { s: number; e: number; ls: Layer[] }[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const s = pts[i];
      const e = pts[i + 1];
      if (e <= s) continue;
      out.push({ s, e, ls: all.filter((l) => l.start <= s && l.end >= e) });
    }
    return out;
  }, [all, text.length]);

  return (
    <Tag data-annot={target} className={className}>
      {segments.map((seg, i) => {
        const chunk = text.slice(seg.s, seg.e);
        if (!seg.ls.length) return <span key={i}>{chunk}</span>;
        const cls = seg.ls.map((l) => l.className).join(" ");
        const note = seg.ls.find((l) => l.id);
        return (
          <mark
            key={i}
            className={cls}
            title={seg.ls.map((l) => l.title).filter(Boolean).join(" · ") || undefined}
            onClick={note?.id ? () => openNote(note.id!) : undefined}
            data-q={seg.ls.filter((l) => l.qid).map((l) => l.qid).join(" ") || undefined}
            data-label={seg.ls.filter((l) => l.label && l.start === seg.s).map((l) => l.label).join(" · ") || undefined}
          >
            {chunk}
          </mark>
        );
      })}
    </Tag>
  );
}

function offsetWithin(container: Element, node: Node, offset: number) {
  const r = document.createRange();
  r.selectNodeContents(container);
  r.setEnd(node, offset);
  return r.toString().length;
}

type Pending = { x: number; y: number; parts: { target: string; start: number; end: number }[] };

/** Provider: owns annotations, the floating Highlight / Note toolbar and the note editor. */
export function AnnotationProvider({
  value,
  onChange,
  enabled = true,
  children,
}: {
  value: Annotation[];
  onChange: (next: Annotation[]) => void;
  enabled?: boolean;
  children: React.ReactNode;
}) {
  const [pending, setPending] = useState<Pending | null>(null);
  const [noteEdit, setNoteEdit] = useState<{ id: string; text: string } | null>(null);
  const [hit, setHit] = useState<{ x: number; y: number; ids: string[] } | null>(null);
  const valueRef = useRef(value);
  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  const readSelection = useCallback(() => {
    if (!enabled) return;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return setPending(null);
    const range = sel.getRangeAt(0);
    const containers = Array.from(document.querySelectorAll("[data-annot]")).filter((el) => range.intersectsNode(el));
    const parts: Pending["parts"] = [];
    for (const el of containers) {
      const len = (el.textContent ?? "").length;
      const start = el.contains(range.startContainer) ? offsetWithin(el, range.startContainer, range.startOffset) : 0;
      const end = el.contains(range.endContainer) ? offsetWithin(el, range.endContainer, range.endOffset) : len;
      if (end > start) parts.push({ target: el.getAttribute("data-annot")!, start, end });
    }
    if (!parts.length) return setPending(null);
    const rect = range.getBoundingClientRect();
    setPending({ x: rect.left + rect.width / 2, y: rect.top, parts });
    // Take the selection over: show it with our own tint and clear the browser's, so browser add-ons
    // (Edge "Ask Copilot", Yandex search/translate pop-ups…) have nothing to act on. Only Highlight / Note remain.
    const H = (globalThis as { Highlight?: new (...r: Range[]) => unknown }).Highlight;
    const reg = (globalThis.CSS as unknown as { highlights?: Map<string, unknown> } | undefined)?.highlights;
    if (H && reg) reg.set("annot-pending", new H(range.cloneRange()));
    sel.removeAllRanges();
  }, [enabled]);

  const clearPendingTint = () => (globalThis.CSS as unknown as { highlights?: Map<string, unknown> } | undefined)?.highlights?.delete("annot-pending");

  useEffect(() => {
    // capture phase + synchronous, so the selection is gone before the browser shows its own menu
    const up = (e: Event) => {
      if ((e.target as HTMLElement | null)?.closest?.("[data-annot-ui]")) return;
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed) readSelection();
      else
        setPending((p) => {
          if (p) clearPendingTint();
          return null;
        });
    };
    const late = (e: Event) => setTimeout(() => up(e), 0);
    // no browser context menu on exam text (as in the real computer-delivered test)
    const menu = (e: MouseEvent) => {
      if ((e.target as HTMLElement | null)?.closest?.("[data-annot], .exam-root")) e.preventDefault();
    };
    document.addEventListener("mouseup", up, true);
    document.addEventListener("keyup", late, true);
    document.addEventListener("touchend", late, true);
    document.addEventListener("contextmenu", menu, true);
    return () => {
      document.removeEventListener("mouseup", up, true);
      document.removeEventListener("keyup", late, true);
      document.removeEventListener("touchend", late, true);
      document.removeEventListener("contextmenu", menu, true);
    };
  }, [readSelection]);

  // clicking an existing highlight offers "Clear"
  useEffect(() => {
    if (!enabled) return;
    const onClick = (e: MouseEvent) => {
      const el = e.target as HTMLElement;
      if (!el.matches("mark.hl")) return;
      const container = el.closest("[data-annot]");
      if (!container) return;
      const target = container.getAttribute("data-annot")!;
      const pos = offsetWithin(container, el.firstChild ?? el, 0);
      const ids = valueRef.current.filter((a) => a.target === target && a.start <= pos && a.end > pos && a.kind === "highlight").map((a) => a.id);
      if (!ids.length) return;
      const r = el.getBoundingClientRect();
      setHit({ x: r.left + r.width / 2, y: r.top, ids });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [enabled]);

  const add = (kind: "highlight" | "note") => {
    if (!pending) return;
    const created: Annotation[] = pending.parts.map((p) => ({ id: Math.random().toString(36).slice(2, 10), ...p, kind, note: kind === "note" ? "" : undefined }));
    onChange([...valueRef.current, ...created]);
    window.getSelection()?.removeAllRanges();
    clearPendingTint();
    setPending(null);
    if (kind === "note") setNoteEdit({ id: created[0].id, text: "" });
  };

  const ctx = useMemo<Ctx>(
    () => ({
      annotations: value,
      enabled,
      openNote: (id) => {
        const a = valueRef.current.find((x) => x.id === id);
        if (a) setNoteEdit({ id, text: a.note ?? "" });
      },
    }),
    [value, enabled],
  );

  return (
    <AnnotCtx.Provider value={ctx}>
      {children}
      {pending && enabled
        ? createPortal(
            <div
              data-annot-ui
              className="fixed z-[80] flex -translate-x-1/2 -translate-y-full gap-1 rounded-lg bg-[#1f2023] p-1 shadow-xl"
              style={{ left: pending.x, top: pending.y - 8 }}
              onMouseDown={(e) => e.preventDefault()}
            >
              <ToolBtn onClick={() => add("highlight")} icon={<Highlighter size={14} />}>
                Highlight
              </ToolBtn>
              <ToolBtn onClick={() => add("note")} icon={<StickyNote size={14} />}>
                Note
              </ToolBtn>
            </div>,
            document.body,
          )
        : null}
      {hit && enabled
        ? createPortal(
            <>
              <div className="fixed inset-0 z-[79]" onClick={() => setHit(null)} />
              <div data-annot-ui className="fixed z-[80] -translate-x-1/2 -translate-y-full rounded-lg bg-[#1f2023] p-1 shadow-xl" style={{ left: hit.x, top: hit.y - 8 }}>
                <ToolBtn
                  onClick={() => {
                    onChange(valueRef.current.filter((a) => !hit.ids.includes(a.id)));
                    setHit(null);
                  }}
                  icon={<Trash2 size={14} />}
                >
                  Clear highlight
                </ToolBtn>
              </div>
            </>,
            document.body,
          )
        : null}
      {noteEdit
        ? createPortal(
            <div className="fixed inset-0 z-[90] grid place-items-center bg-black/30 p-4" onMouseDown={(e) => e.target === e.currentTarget && setNoteEdit(null)}>
              <div className="w-full max-w-md rounded-xl bg-card p-4 text-ink shadow-2xl" style={{ fontFamily: "Arial, sans-serif" }}>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[15px] font-bold">Note</span>
                  <button onClick={() => setNoteEdit(null)} aria-label="Close" className="rounded p-1 hover:bg-black/5">
                    <X size={16} />
                  </button>
                </div>
                <textarea
                  autoFocus
                  value={noteEdit.text}
                  onChange={(e) => setNoteEdit({ ...noteEdit, text: e.target.value })}
                  className="h-32 w-full resize-none rounded-md border border-[#6b6a70] p-2 text-[14px] outline-none focus:border-[#3a3b40]"
                  placeholder="Type your note…"
                />
                <div className="mt-3 flex justify-between">
                  <button
                    onClick={() => {
                      onChange(valueRef.current.filter((a) => a.id !== noteEdit.id));
                      setNoteEdit(null);
                    }}
                    className="flex items-center gap-1 rounded-md px-3 py-1.5 text-[13px] text-[#c70f0f] hover:bg-[#f6dcd6]"
                  >
                    <Trash2 size={14} /> Delete note
                  </button>
                  <button
                    onClick={() => {
                      onChange(valueRef.current.map((a) => (a.id === noteEdit.id ? { ...a, note: noteEdit.text } : a)));
                      setNoteEdit(null);
                    }}
                    className="rounded-md bg-[#1f2023] px-4 py-1.5 text-[13px] font-semibold text-white"
                  >
                    Save
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </AnnotCtx.Provider>
  );
}

function ToolBtn({ onClick, icon, children }: { onClick: () => void; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[12.5px] font-semibold text-white hover:bg-white/15" style={{ fontFamily: "Arial, sans-serif" }}>
      {icon}
      {children}
    </button>
  );
}

/* ───────── Markdown-lite for instructions and completion stems ───────── */

/** With a `target`, every line can be highlighted and noted (bold kept); without, plain formatted text. */
export function Rich({ text, className, target }: { text: string; className?: string; target?: string }) {
  const lines = text.split("\n");
  return (
    <div className={className}>
      {lines.map((ln, i) => (
        <div key={i} className={ln.trim() ? undefined : "h-2"}>
          {target && ln.trim() ? <AnnotInline target={`${target}:${i}`} text={ln} /> : inline(ln)}
        </div>
      ))}
    </div>
  );
}

/** Highlightable text that keeps **bold** markers as bold (they are layers, so offsets stay on the plain text). */
export function AnnotInline({ target, text, className }: { target: string; text: string; className?: string }) {
  const { plain, bold } = useMemo(() => {
    let out = "";
    const b: Layer[] = [];
    for (const part of text.split(/(\*\*[^*]+\*\*)/g)) {
      if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
        const t = part.slice(2, -2);
        b.push({ start: out.length, end: out.length + t.length, className: "rich-b" });
        out += t;
      } else out += part;
    }
    return { plain: out, bold: b };
  }, [text]);
  if (!plain) return null;
  return <AnnotText target={target} text={plain} layers={bold} className={className} />;
}

export function inline(s: string): React.ReactNode[] {
  const parts = s.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) => (p.startsWith("**") && p.endsWith("**") ? <strong key={i}>{p.slice(2, -2)}</strong> : <span key={i}>{p}</span>));
}
