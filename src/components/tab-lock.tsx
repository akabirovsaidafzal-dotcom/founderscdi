"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Loader2, LockKeyhole } from "lucide-react";

/*
 * Per-tab sign-in. The session cookie is shared by every tab of the browser, so on its own
 * signing in once would unlock all open tabs. Each tab therefore also has to hold the session id
 * in its own sessionStorage, which is only written by a sign-in made in that tab
 * (or copied by the browser into a tab opened from it).
 */

const KEY = "fcdi_tab";
const noop = () => () => {};

function read() {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function unlockThisTab(sid: string) {
  try {
    sessionStorage.setItem(KEY, sid);
  } catch {}
}

export function lockThisTab() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {}
}

/** Only a same-site path is accepted as a return address. */
export function safeNext(fallback: string) {
  const n = new URLSearchParams(window.location.search).get("next");
  return n && n.startsWith("/") && !n.startsWith("//") ? n : fallback;
}

/** Wraps signed-in areas: shows them only in tabs that signed in themselves. */
export function TabGate({ sid, loginHref, children }: { sid: string | null; loginHref: string; children: React.ReactNode }) {
  const stored = useSyncExternalStore(noop, read, () => "__server__");
  const ok = !!sid && stored === sid;
  const pending = stored === "__server__";

  useEffect(() => {
    if (pending || ok) return;
    const next = window.location.pathname + window.location.search;
    window.location.replace(`${loginHref}?next=${encodeURIComponent(next)}`);
  }, [pending, ok, loginHref]);

  if (ok) return <>{children}</>;
  return (
    <div className="grid min-h-svh place-items-center bg-paper px-4">
      <div className="flex flex-col items-center text-center">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-ink text-white">{pending ? <Loader2 size={20} className="animate-spin" /> : <LockKeyhole size={20} />}</span>
        <p className="mt-3 text-[14px] font-semibold">{pending ? "Loading…" : "Please sign in on this tab"}</p>
      </div>
    </div>
  );
}

/** On a sign-in page: if this tab is already signed in, go straight back to the app. */
export function ResumeIfUnlocked({ sid, to }: { sid: string | null; to: string }) {
  useEffect(() => {
    if (sid && read() === sid) window.location.replace(safeNext(to));
  }, [sid, to]);
  return null;
}

/** After a successful sign-in action: unlock this tab and continue. */
export function useFinishSignIn(state: { ok?: { sid: string; to: string } } | undefined) {
  useEffect(() => {
    if (!state?.ok) return;
    unlockThisTab(state.ok.sid);
    window.location.replace(safeNext(state.ok.to));
  }, [state]);
}
