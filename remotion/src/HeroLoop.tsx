import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import { ReadingCard, SeatTicket, clamp } from "./Card";
import { BODY, C, DISPLAY, GOAL, fmt } from "./theme";

const FROM = GOAL * 0.74;
const TO = GOAL * 0.82;

/**
 * HeroLoop — 12 s, seamless: the Reading card resolves, IELTSPoints fly into the free-seat ticket, the
 * ticket counts up, then everything crossfades back to the opening frame. Same story as the landing hero.
 * layout "wide" = 1920×1080, "square" = 1080×1080.
 */
export function HeroLoop({ layout }: { layout: "wide" | "square" }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const back = interpolate(t, [11.1, 11.9], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });
  const count = interpolate(t, [6.95, 8.65], [FROM, TO], { ...clamp, easing: Easing.out(Easing.quad) });
  const value = Math.round((count + (FROM - count) * back) / 1000) * 1000;
  const bump = 1 + 0.1 * Math.max(0, Math.sin(Math.min(1, Math.max(0, (t - 6.95) / 0.7)) * Math.PI * 4)) * (t < 7.7 ? 1 : 0);

  const wide = layout === "wide";
  const cardW = wide ? 820 : 900;
  const card = { x: wide ? 1000 : 90, y: wide ? 230 : 420 };
  const ticket = { x: wide ? 930 : 120, y: wide ? 740 : 880 };
  const src = { x: card.x + cardW * 0.25, y: card.y + (wide ? 230 : 250) };
  const sink = { x: ticket.x + 54, y: ticket.y + 54 };
  const float = Math.sin((t / 12) * Math.PI * 2);

  return (
    <AbsoluteFill style={{ background: C.void, fontFamily: BODY, color: C.white, overflow: "hidden" }}>
      <AbsoluteFill style={{ background: `radial-gradient(42% 46% at ${wide ? 72 : 60}% ${wide ? 38 : 62}%, rgba(237,21,21,.38), transparent 70%)` }} />
      <AbsoluteFill
        style={{
          opacity: 0.5,
          backgroundImage: "linear-gradient(rgba(255,255,255,.045) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.045) 1px, transparent 1px)",
          backgroundSize: "64px 64px",
          maskImage: "radial-gradient(ellipse 70% 60% at 60% 40%, #000 30%, transparent 75%)",
        }}
      />

      {/* headline */}
      <div style={{ position: "absolute", left: wide ? 130 : 90, top: wide ? 300 : 110, width: wide ? 820 : 900 }}>
        <div style={{ display: "inline-flex", gap: 12, alignItems: "center", padding: "10px 20px", borderRadius: 99, border: "2px solid rgba(255,255,255,.15)", background: "rgba(255,255,255,.06)", fontWeight: 600, fontSize: wide ? 22 : 26 }}>
          <span style={{ width: 10, height: 10, borderRadius: 99, background: C.red }} /> {fmt(GOAL)} IELTSPoints = a free official IELTS seat
        </div>
        <div style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: wide ? 80 : 96, lineHeight: 0.98, whiteSpace: "nowrap", letterSpacing: "-0.025em", textTransform: "uppercase", marginTop: 30 }}>
          <div>Prepare for IELTS.</div>
          <div style={{ color: C.red, position: "relative", display: "inline-block" }}>
            Win a free seat.
            <svg viewBox="0 0 300 14" preserveAspectRatio="none" style={{ position: "absolute", left: 0, bottom: -16, width: "100%", height: 20 }}>
              <path d="M3 9 C 60 3, 120 12, 180 6 S 270 4, 297 8" fill="none" stroke={C.red} strokeWidth="5" strokeLinecap="round" />
            </svg>
          </div>
        </div>
        {wide ? (
          <div style={{ marginTop: 44, fontSize: 30, fontWeight: 700, color: "rgba(255,255,255,.85)" }}>
            founderscdi.uz
          </div>
        ) : null}
      </div>

      {/* floating 3D props */}
      <Img src={staticFile("login/01-headphones.webp")} style={{ position: "absolute", width: 150, left: wide ? card.x - 70 : card.x + cardW - 110, top: card.y - (wide ? 130 : 110) + float * 10, transform: `rotate(${-10 + float * 3}deg)` }} />
      <Img src={staticFile("login/03-pen.webp")} style={{ position: "absolute", width: 150, left: card.x + cardW - 70, top: card.y + (wide ? 470 : 520) - float * 10, transform: `rotate(${8 - float * 3}deg)` }} />

      {/* the card: plays, then crossfades back to its opening state for a seamless loop */}
      <div style={{ position: "absolute", left: card.x, top: card.y }}>
        <div style={{ opacity: 1 - back }}>
          <ReadingCard t={t} fps={fps} width={cardW} />
        </div>
        <div style={{ position: "absolute", inset: 0, opacity: back }}>
          <ReadingCard t={0} fps={fps} width={cardW} />
        </div>
      </div>

      <div style={{ position: "absolute", left: ticket.x, top: ticket.y }}>
        <SeatTicket value={value} width={wide ? 520 : 560} bump={bump} />
      </div>

      {/* IELTSPoints flying from the passage into the ticket */}
      {Array.from({ length: 9 }, (_, i) => {
        const start = 6.1 + i * 0.08;
        const p = interpolate(t, [start, start + 0.95], [0, 1], clamp);
        if (p <= 0 || p >= 1) return null;
        const x = interpolate(Easing.in(Easing.quad)(p), [0, 1], [src.x + (i - 4) * 18, sink.x]);
        const y = interpolate(Easing.in(Easing.back(1.6))(p), [0, 1], [src.y, sink.y]);
        const o = interpolate(p, [0, 0.12, 0.85, 1], [0, 1, 1, 0]);
        return <div key={i} style={{ position: "absolute", left: x - 8, top: y - 8, width: 16, height: 16, borderRadius: 99, background: C.red, boxShadow: "0 0 18px rgba(237,21,21,.8)", opacity: o }} />;
      })}

      {!wide ? <div style={{ position: "absolute", left: 90, bottom: 50, fontSize: 30, fontWeight: 700, color: "rgba(255,255,255,.85)" }}>founderscdi.uz</div> : null}
    </AbsoluteFill>
  );
}
