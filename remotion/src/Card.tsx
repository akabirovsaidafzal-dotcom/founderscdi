import { Img, interpolate, spring, staticFile } from "remotion";
import { BODY, C, DISPLAY, GOAL, fmt } from "./theme";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const pop = (t: number, at: number, fps: number) => spring({ frame: Math.max(0, (t - at) * fps), fps, config: { damping: 11, stiffness: 160, mass: 0.6 } }) * (t >= at ? 1 : 0);
const fade = (t: number, at: number, d = 0.4) => interpolate(t, [at, at + d], [0, 1], clamp);

/** The Reading test card at time t (seconds): the same story as the landing page's live hero card. */
export function ReadingCard({ t, fps, width = 820 }: { t: number; fps: number; width?: number }) {
  const s = width / 820;
  const secs = 52 * 60 + 7 - Math.floor(Math.max(0, t));
  const clock = `${String(Math.floor(secs / 60)).padStart(2, "0")}:${String(secs % 60).padStart(2, "0")}`;
  const ev1 = fade(t, 1.1, 0.5);
  const ev2 = fade(t, 4.6, 0.5);
  const q = [
    { n: 1, text: "Tea was first drunk in China.", at: 1.8, kind: "ok" as const, key: "TRUE" },
    { n: 2, text: "Monks disliked tea.", at: 3.1, kind: "bad" as const, key: "NOT GIVEN", given: "FALSE" },
    { n: 3, text: "Tea was used as medicine.", at: 4.9, kind: "skip" as const, key: "TRUE" },
  ];
  return (
    <div style={{ width: 820, transform: `scale(${s})`, transformOrigin: "top left", fontFamily: BODY, color: C.ink, background: C.white, borderRadius: 36, overflow: "hidden", boxShadow: "0 60px 160px -50px rgba(237,21,21,.6), 0 40px 80px -30px rgba(0,0,0,.8)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 18, padding: "22px 28px", borderBottom: `2px solid ${C.line}` }}>
        <Img src={staticFile("brand/mark-red.png")} style={{ width: 28 }} />
        <span style={{ fontWeight: 700, fontSize: 21, letterSpacing: 1 }}>READING · PASSAGE 1</span>
        <span style={{ marginLeft: "auto", fontWeight: 700, fontSize: 22, background: C.paper2, padding: "6px 14px", borderRadius: 10, fontVariantNumeric: "tabular-nums" }}>{clock}</span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr" }}>
        <div style={{ padding: 28, borderRight: `2px solid ${C.line}`, fontSize: 21, lineHeight: 1.6, color: C.ink2 }}>
          <div style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: 26, color: C.ink }}>The Story of Tea</div>
          <p style={{ margin: "12px 0 0" }}>
            According to Chinese tradition,{" "}
            <span style={{ background: `rgba(220,252,231,${ev1})`, boxShadow: `inset 0 -3px 0 rgba(21,128,61,${ev1})`, borderRadius: 4 }}>tea was discovered in 2737 BC</span> when leaves blew into the emperor’s water.
          </p>
          <p style={{ margin: "12px 0 0" }}>
            For centuries it was valued for its <span style={{ background: `rgba(238,236,234,${ev2})`, boxShadow: `inset 0 -3px 0 rgba(107,106,112,${ev2})`, borderRadius: 4 }}>healing powers</span>.
          </p>
        </div>
        <div style={{ padding: 24, display: "flex", flexDirection: "column", gap: 14 }}>
          {q.map((x) => {
            const on = t >= x.at;
            const p = pop(t, x.at, fps);
            const tone = !on ? { b: C.line, bg: C.white } : x.kind === "ok" ? { b: C.okLine, bg: C.okBg } : x.kind === "bad" ? { b: C.redDeep, bg: C.white } : { b: C.line, bg: C.paper2 };
            const strike = interpolate(t, [3.4, 3.8], [0, 1], clamp);
            const key = fade(t, x.at + (x.kind === "bad" ? 0.65 : 0.2));
            return (
              <div key={x.n} style={{ border: `2px solid ${tone.b}`, background: tone.bg, borderRadius: 16, padding: "12px 16px", fontSize: 20, boxShadow: on && x.kind === "bad" ? `inset 5px 0 0 ${C.redDeep}` : "none" }}>
                <div style={{ display: "flex", gap: 12, fontWeight: 500 }}>
                  <span style={{ width: 30, height: 30, border: "2px solid rgba(31,32,35,.2)", borderRadius: 6, display: "grid", placeItems: "center", fontWeight: 700, fontSize: 16 }}>{x.n}</span>
                  {x.text}
                </div>
                <div style={{ marginTop: 6, paddingLeft: 42, fontSize: 16, fontWeight: 700, display: "flex", flexWrap: "wrap", columnGap: 10, alignItems: "center", minHeight: 22, whiteSpace: "nowrap" }}>
                  <span style={{ transform: `scale(${p})`, display: "inline-block", color: x.kind === "ok" ? C.ok : x.kind === "bad" ? C.redDeep : C.ink2 }}>
                    {x.kind === "ok" ? "✓ Correct" : x.kind === "bad" ? "✕ Wrong" : "— Not answered"}
                  </span>
                  {x.given && on ? (
                    <span style={{ color: C.ink2, whiteSpace: "nowrap" }}>
                      you:{" "}
                      <span style={{ position: "relative" }}>
                        {x.given}
                        <span style={{ position: "absolute", left: -2, right: -2, top: "52%", height: 3, background: C.redDeep, transform: `scaleX(${strike})`, transformOrigin: "left" }} />
                      </span>
                    </span>
                  ) : null}
                  <span style={{ opacity: key, color: C.ink2 }}>
                    key: <b style={{ color: C.ink }}>{x.key}</b>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** The free-seat ticket with its progress bar. */
export function SeatTicket({ value, width = 460, bump = 1 }: { value: number; width?: number; bump?: number }) {
  return (
    <div style={{ width, display: "flex", alignItems: "center", gap: 22, padding: 22, background: C.white, borderRadius: 26, boxShadow: "0 30px 70px -30px rgba(0,0,0,.6)", fontFamily: BODY, color: C.ink }}>
      <div style={{ width: 64, height: 64, borderRadius: 16, background: C.red, display: "grid", placeItems: "center", transform: `scale(${bump})` }}>
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
          <path d="M13 5v2M13 17v2M13 11v2" />
        </svg>
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 19, fontWeight: 600, whiteSpace: "nowrap", gap: 12 }}>
          <span style={{ color: C.ink2 }}>Free IELTS seat</span>
          <span style={{ fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
            {fmt(value)} <span style={{ fontWeight: 500, color: C.ink2 }}>/ {fmt(GOAL)}</span>
          </span>
        </div>
        <div style={{ marginTop: 12, height: 12, borderRadius: 99, background: C.paper2, overflow: "hidden" }}>
          <div style={{ height: "100%", width: "100%", background: C.red, borderRadius: 99, transform: `scaleX(${value / GOAL})`, transformOrigin: "left" }} />
        </div>
      </div>
    </div>
  );
}

export { clamp, fade, pop };
