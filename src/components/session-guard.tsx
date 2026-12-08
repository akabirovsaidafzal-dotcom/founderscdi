"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Clock3 } from "lucide-react";
import { Button } from "@/components/ui";

/*
 * Client half of the session timeouts (the server enforces them — see lib/session-policy and proxy.ts).
 *  - real activity on the page (typing, clicking, scrolling) is reported at most once a minute, so working on
 *    one page for a long time (a writing task, a reading passage) keeps the session alive
 *  - two minutes before the session ends a short warning appears; "Stay signed in" counts as activity
 *  - other tabs are respected: before warning, the real deadline is re-read from the server
 *  - at the deadline the page reloads and the server sends the user to sign in again
 */
const WARN_MS = 2 * 60 * 1000;
const PING_EVERY_MS = 60 * 1000;

type Deadline = { endsAt: number; reason: "idle" | "absolute" };

const fmt = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export function SessionGuard() {
  const pathname = usePathname();
  const [deadline, setDeadline] = useState<Deadline | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const dirty = useRef(false);
  const lastPing = useRef(0);
  const rechecked = useRef(false);
  const ended = useRef(false);

  const end = useCallback(() => {
    if (ended.current) return;
    ended.current = true;
    window.location.reload(); // the server sees the expired session and shows sign-in
  }, []);

  const sync = useCallback(
    async (method: "GET" | "POST") => {
      try {
        const r = await fetch("/api/session", { method, cache: "no-store", credentials: "same-origin" });
        if (r.status === 401) return end();
        if (!r.ok) return;
        const j = (await r.json()) as { endsAt: number; reason: Deadline["reason"]; now: number };
        const skew = Date.now() - j.now; // server clock -> this device's clock
        rechecked.current = false;
        if (method === "POST") lastPing.current = Date.now();
        setDeadline({ endsAt: j.endsAt + skew, reason: j.reason });
      } catch {
        // offline: keep the last known deadline
      }
    },
    [end],
  );

  // a navigation is already activity on the server; just read the new deadline
  useEffect(() => {
    // reading the server's deadline after each navigation is the point of this effect
    // eslint-disable-next-line react-hooks/set-state-in-effect
    sync("GET");
  }, [pathname, sync]);

  // note real activity; report it at most once a minute while the tab is visible
  useEffect(() => {
    const mark = () => {
      dirty.current = true;
    };
    const opts = { passive: true, capture: true } as const;
    const evs = ["pointerdown", "keydown", "wheel", "touchstart", "scroll", "input"] as const;
    evs.forEach((e) => window.addEventListener(e, mark, opts));
    const id = window.setInterval(() => {
      if (dirty.current && document.visibilityState === "visible" && Date.now() - lastPing.current >= PING_EVERY_MS) {
        dirty.current = false;
        sync("POST");
      }
    }, 10_000);
    const onVisible = () => document.visibilityState === "visible" && sync("GET");
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      evs.forEach((e) => window.removeEventListener(e, mark, opts));
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [sync]);

  // countdown
  useEffect(() => {
    if (!deadline) return;
    const tick = () => {
      const ms = deadline.endsAt - Date.now();
      setLeft(ms);
      if (ms <= 0) return end();
      if (ms <= WARN_MS && !rechecked.current) {
        rechecked.current = true; // another tab may have kept the session alive
        sync("GET");
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [deadline, end, sync]);

  useEffect(() => {
    // once the session has been extended past the warning window, a later warning must show again
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (left !== null && left > WARN_MS) setDismissed(false);
  }, [left]);

  const show = left !== null && left > 0 && left <= WARN_MS && !(deadline?.reason === "absolute" && dismissed);
  const absolute = deadline?.reason === "absolute";

  return (
    <AnimatePresence>
      {show ? (
        <motion.div
          key="session-warning"
          className="fixed inset-0 z-[90] grid place-items-center bg-ink/35 p-4 backdrop-blur-[2px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
        >
          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="session-warning-title"
            aria-describedby="session-warning-text"
            className="w-full max-w-[400px] rounded-3xl border border-line bg-paper p-6 shadow-[0_24px_60px_-20px_rgb(31_32_35/0.45)]"
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
          >
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-red/10 text-red">
                <Clock3 size={19} />
              </span>
              <h2 id="session-warning-title" className="text-[17px] font-bold text-ink">
                {absolute ? "Your session is ending" : "Still there?"}
              </h2>
            </div>
            <p id="session-warning-text" className="mt-3 text-[14px] leading-relaxed text-ink-2">
              {absolute
                ? "For your security, sessions end after a set time. You'll be asked to sign in again in "
                : "You've been inactive for a while. For your security you'll be signed out in "}
              <b className="tabular text-ink" aria-live="polite">
                {fmt(left ?? 0)}
              </b>
              .
            </p>
            <div className="mt-5 flex justify-end gap-2">
              {absolute ? (
                <Button size="sm" onClick={() => setDismissed(true)}>
                  OK
                </Button>
              ) : (
                <Button size="sm" autoFocus onClick={() => sync("POST")}>
                  Stay signed in
                </Button>
              )}
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
