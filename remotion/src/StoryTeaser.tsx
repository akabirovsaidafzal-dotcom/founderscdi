import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ReadingCard, SeatTicket, clamp } from "./Card";
import { BODY, C, DISPLAY, GOAL, fmt } from "./theme";

/**
 * StoryTeaser — 1080×1920, 15 s, for Telegram stories.
 * 0–3 s hook "Win a free IELTS seat" · 3–9 s a live Reading test · 9–12 s the IELTSPoints counter fills
 * the free seat · 12–15 s call to action, founderscdi.uz.
 */
export function StoryTeaser() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const scene = (a: number, b: number) => interpolate(t, [a, a + 0.35, b - 0.35, b], [0, 1, 1, 0], clamp);
  const rise = (a: number) => interpolate(t, [a, a + 0.6], [60, 0], { ...clamp, easing: Easing.out(Easing.cubic) });

  // 1 · hook
  const hook = ["Win", "a", "free", "IELTS", "seat"];
  // 3 · counter
  const pts = interpolate(t, [9.2, 11.4], [0, GOAL], { ...clamp, easing: Easing.out(Easing.cubic) });
  // 4 · CTA
  const cta = spring({ frame: Math.max(0, frame - 12.2 * fps), fps, config: { damping: 12, stiffness: 140 } });

  return (
    <AbsoluteFill style={{ background: C.void, color: C.white, fontFamily: BODY, overflow: "hidden" }}>
      <AbsoluteFill style={{ background: "radial-gradient(60% 40% at 50% 45%, rgba(237,21,21,.35), transparent 70%)" }} />
      <div style={{ position: "absolute", top: 90, left: 0, right: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 16 }}>
        <Img src={staticFile("brand/mark-red.png")} style={{ width: 46 }} />
        <span style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: 34, letterSpacing: "0.06em" }}>FOUNDERS CDI</span>
      </div>

      {/* 1 · hook */}
      <AbsoluteFill style={{ opacity: scene(0, 3.1), justifyContent: "center", padding: 90 }}>
        <div style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: 168, lineHeight: 0.95, letterSpacing: "-0.035em", textTransform: "uppercase" }}>
          {hook.map((w, i) => {
            const s = spring({ frame: Math.max(0, frame - (0.15 + i * 0.16) * fps), fps, config: { damping: 13, stiffness: 150 } });
            return (
              <div key={w} style={{ overflow: "hidden" }}>
                <div style={{ transform: `translateY(${(1 - s) * 110}%)`, color: i >= 2 ? C.red : C.white }}>{w}</div>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>

      {/* 2 · the live test */}
      <AbsoluteFill style={{ opacity: scene(3, 9.1), alignItems: "center", justifyContent: "center" }}>
        <div style={{ transform: `translateY(${rise(3)}px)`, display: "flex", flexDirection: "column", alignItems: "center", gap: 40 }}>
          <div style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: 64, textAlign: "center", lineHeight: 1.05 }}>
            The same screen as
            <br />
            <span style={{ color: C.red }}>the real computer test</span>
          </div>
          <div style={{ width: 940, height: 560 }}>
            <ReadingCard t={(t - 3) * 1.05 + 0.4} fps={fps} width={940} />
          </div>
        </div>
      </AbsoluteFill>

      {/* 3 · points fill the free seat */}
      <AbsoluteFill style={{ opacity: scene(9, 12.1), alignItems: "center", justifyContent: "center", textAlign: "center" }}>
        <div style={{ transform: `translateY(${rise(9)}px)` }}>
          <div style={{ fontSize: 44, fontWeight: 600, color: "rgba(255,255,255,.8)" }}>Every test earns IELTSPoints</div>
          <div style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: 150, letterSpacing: "-0.03em", fontVariantNumeric: "tabular-nums", marginTop: 20 }}>{fmt(pts)}</div>
          <div style={{ display: "flex", justifyContent: "center", marginTop: 40 }}>
            <SeatTicket value={pts} width={820} />
          </div>
          <div style={{ marginTop: 40, fontSize: 44, fontWeight: 700 }}>= a free official IELTS seat</div>
        </div>
      </AbsoluteFill>

      {/* 4 · call to action */}
      <AbsoluteFill style={{ opacity: interpolate(t, [12, 12.35], [0, 1], clamp), alignItems: "center", justifyContent: "center", textAlign: "center" }}>
        <div style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: 110, lineHeight: 1, letterSpacing: "-0.03em" }}>
          Your free IELTS
          <br />
          seat starts with
          <br />
          <span style={{ color: C.red }}>one test.</span>
        </div>
        <div style={{ marginTop: 80, transform: `scale(${0.6 + 0.4 * cta})`, background: C.red, borderRadius: 999, padding: "34px 70px", fontFamily: DISPLAY, fontWeight: 800, fontSize: 64, boxShadow: "0 30px 80px -20px rgba(237,21,21,.9)" }}>
          founderscdi.uz
        </div>
        <div style={{ marginTop: 40, fontSize: 40, color: "rgba(255,255,255,.85)", fontWeight: 600 }}>Free account, no card needed.</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
}
