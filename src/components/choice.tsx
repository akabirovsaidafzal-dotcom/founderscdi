"use client";

import { useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Check, FileCheck2, FileUp, Loader2, X } from "lucide-react";
import { cx } from "./ui";

/* Shared controls so "what did I choose / why can't I press this / did my file attach" is always obvious. */

export type OptionState = "idle" | "selected" | "right" | "wrong" | "missed";

/** One answer option. Selected = red outline, tint and filled dot; after checking: green right, red wrong. */
export function OptionButton({
  state,
  letter,
  children,
  onClick,
  disabled,
  className,
}: {
  state: OptionState;
  letter?: string;
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  const tone = {
    idle: "border-line bg-card text-ink hover:border-line-2 hover:bg-paper",
    selected: "border-red bg-red-50 text-ink shadow-[0_0_0_3px_rgb(237_21_21/0.12)]",
    right: "border-ok bg-ok-bg text-ok",
    wrong: "border-bad bg-bad-bg text-bad",
    missed: "border-ok-line border-dashed bg-card text-ok",
  }[state];
  return (
    <button
      type="button"
      role="radio"
      aria-checked={state === "selected" || state === "wrong"}
      onClick={onClick}
      disabled={disabled}
      className={cx(
        "group flex w-full items-center gap-3 rounded-xl border-[1.5px] px-3.5 py-2.5 text-left text-[14px] transition-[background-color,border-color,box-shadow,color,transform] duration-200 active:scale-[0.99] disabled:cursor-default",
        state !== "idle" && "font-semibold",
        tone,
        className,
      )}
    >
      <span
        className={cx(
          "grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full border-[1.5px] font-display text-[11px] font-extrabold leading-none transition-colors duration-200 [&>*]:block",
          state === "selected" ? "border-red bg-red text-[#fff]" : state === "right" ? "border-ok bg-ok text-[#fff]" : state === "wrong" ? "border-bad bg-bad text-[#fff]" : state === "missed" ? "border-ok text-ok" : "border-line-2 text-muted group-hover:border-ink/40",
        )}
      >
        {state === "right" ? <Check size={13} strokeWidth={3} className="pop-in" /> : state === "wrong" ? <X size={13} strokeWidth={3} className="pop-in" /> : state === "selected" ? (letter ?? <span className="pop-in h-2 w-2 rounded-full bg-[#fff]" />) : (letter ?? null)}
      </span>
      <span className="min-w-0 flex-1">{children}</span>
      {state === "selected" ? <Check size={16} strokeWidth={2.5} className="pop-in shrink-0 text-red" /> : null}
    </button>
  );
}

/** The reason a button can't be pressed yet, shown next to it (instead of a silently faded button). */
export function Hint({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "bad" }) {
  return <span className={cx("text-[13px] font-medium", tone === "bad" ? "text-bad" : "text-muted")}>{children}</span>;
}

const size = (b: number) => (b < 1024 ? `${b} B` : b < 1024 * 1024 ? `${Math.round(b / 1024)} KB` : `${(b / 1024 / 1024).toFixed(1)} MB`);

/**
 * File field for forms: a drop zone that shows the chosen file (name, size, a tick) and can be changed
 * or cleared. The real <input> keeps its name, so plain server-action forms work unchanged.
 */
export function FilePicker({
  name,
  accept,
  multiple,
  required,
  label = "Choose a file",
  hint,
  onFiles,
  compact,
}: {
  name?: string;
  accept?: string;
  multiple?: boolean;
  required?: boolean;
  label?: string;
  hint?: string;
  onFiles?: (files: File[]) => void;
  compact?: boolean;
}) {
  const ref = useRef<HTMLInputElement | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [over, setOver] = useState(false);
  const set = (list: FileList | null) => {
    const f = [...(list ?? [])];
    setFiles(f);
    onFiles?.(f);
  };
  const clear = () => {
    if (ref.current) ref.current.value = "";
    set(null);
  };
  const has = files.length > 0;
  return (
    <div className={cx("w-full", compact && "sm:w-auto sm:min-w-[320px] sm:flex-1")}>
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          if (ref.current && e.dataTransfer.files.length) {
            ref.current.files = e.dataTransfer.files;
            set(e.dataTransfer.files);
          }
        }}
        className={cx(
          "flex cursor-pointer items-center gap-3 rounded-2xl border-[1.5px] px-4 transition-[background-color,border-color] duration-200",
          compact ? "py-3" : "py-5",
          has ? "border-ok bg-ok-bg" : over ? "border-ink border-dashed bg-paper-2" : "border-dashed border-line-2 bg-paper/60 hover:border-ink/40",
        )}
      >
        <span className={cx("grid h-10 w-10 shrink-0 place-items-center rounded-xl", has ? "bg-ok text-[#fff]" : "bg-card text-muted shadow-xs")}>
          {has ? <FileCheck2 size={19} /> : <FileUp size={19} />}
        </span>
        <span className="min-w-0 flex-1">
          {has ? (
            <>
              <span className="block truncate text-[14px] font-semibold text-ink">{files.length === 1 ? files[0].name : `${files.length} files selected`}</span>
              <span className="block truncate text-[12px] text-ok">
                {files.length === 1 ? `${size(files[0].size)} · ready` : files.slice(0, 3).map((f) => f.name).join(", ") + (files.length > 3 ? "…" : "")}
              </span>
            </>
          ) : (
            <>
              <span className="block text-[14px] font-semibold text-ink">{label}</span>
              <span className="block text-[12px] text-muted">{hint ?? "Click to browse or drop it here"}</span>
            </>
          )}
        </span>
        {has ? (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              clear();
            }}
            className="shrink-0 rounded-lg px-2.5 py-1.5 text-[12.5px] font-semibold text-ink-2 transition hover:bg-card"
          >
            Remove
          </button>
        ) : null}
        <input ref={ref} type="file" name={name} accept={accept} multiple={multiple} required={required} className="sr-only" onChange={(e) => set(e.target.files)} />
      </label>
    </div>
  );
}

/** Submit button for server-action forms: shows progress while the form is being sent. */
export function SubmitButton({ children, pendingText = "Working…", className }: { children: ReactNode; pendingText?: string; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      disabled={pending}
      className={cx(
        "inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-ink px-4 text-[14px] font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-ink-2 active:scale-[0.98] disabled:opacity-70",
        className,
      )}
    >
      {pending ? <Loader2 size={15} className="animate-spin" /> : null}
      {pending ? pendingText : children}
    </button>
  );
}
