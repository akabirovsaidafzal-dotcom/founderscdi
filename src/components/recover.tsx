"use client";

import { useEffect } from "react";

/* Errors caused by a dropped connection (a script or page chunk that never arrived), not by a bug. */
export function isNetworkError(error: unknown) {
  const m = `${(error as Error)?.name ?? ""} ${(error as Error)?.message ?? ""}`;
  return /ChunkLoadError|Loading (CSS )?chunk|Failed to fetch|NetworkError|Load failed|fetch failed|ERR_CONNECTION|network/i.test(m);
}

const KEY = "fcdi_auto_reload";

/** After a network-type failure, reload the page once by itself (at most once a minute). */
export function useAutoReload(error: unknown) {
  useEffect(() => {
    if (!isNetworkError(error)) return;
    try {
      const last = Number(sessionStorage.getItem(KEY) ?? 0);
      if (Date.now() - last < 60_000) return;
      sessionStorage.setItem(KEY, String(Date.now()));
    } catch {}
    const t = setTimeout(() => window.location.reload(), 1200);
    return () => clearTimeout(t);
  }, [error]);
}

export function ErrorScreen({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  useAutoReload(error);
  const net = isNetworkError(error);
  return (
    <main style={{ minHeight: "100svh", display: "grid", placeItems: "center", padding: 24, background: "#ffffff", color: "#0b0b0c", fontFamily: "Onest, system-ui, sans-serif" }}>
      <div style={{ maxWidth: 420, textAlign: "center" }}>
        <div style={{ width: 48, height: 48, margin: "0 auto", borderRadius: 14, background: "#ed1515" }} aria-hidden />
        <h1 style={{ marginTop: 20, fontFamily: "Manrope, system-ui, sans-serif", fontSize: 24, fontWeight: 800 }}>
          {net ? "The connection dropped" : "Something went wrong"}
        </h1>
        <p style={{ marginTop: 8, fontSize: 15, lineHeight: 1.5, color: "#3f3e44" }}>
          {net ? "Part of the page didn’t load. We’re trying again — if nothing happens, press the button." : "Please try again. If it keeps happening, reload the page."}
        </p>
        <div style={{ marginTop: 20, display: "flex", gap: 10, justifyContent: "center" }}>
          <button onClick={onRetry} style={{ height: 48, padding: "0 20px", borderRadius: 12, border: 0, background: "#ed1515", color: "#fff", fontSize: 16, fontWeight: 700, cursor: "pointer" }}>
            Try again
          </button>
          <button onClick={() => window.location.reload()} style={{ height: 48, padding: "0 20px", borderRadius: 12, border: "1px solid #d8d5d0", background: "#fff", color: "#0b0b0c", fontSize: 16, fontWeight: 600, cursor: "pointer" }}>
            Reload page
          </button>
        </div>
      </div>
    </main>
  );
}
