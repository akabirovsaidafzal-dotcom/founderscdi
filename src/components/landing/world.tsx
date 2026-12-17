/* eslint-disable @next/next/no-img-element */
import Image from "next/image";
import { Map } from "lucide-react";

/* Route across the island, in the artwork's own 1000×707 frame (same frame as the student Learning world map):
   Reading jungle → Listening coast → central plaza → Writing peaks → the IELTS summit. */
export const WORLD_PATH = "M262 219 C 200 280, 220 360, 294 371 S 420 322, 494 300 S 600 232, 681 219 S 728 112, 700 58";
const PINS: { label: string; x: number; y: number; at: number }[] = [
  { label: "Reading jungle", x: 262, y: 219, at: 0.02 },
  { label: "Listening coast", x: 294, y: 371, at: 0.3 },
  { label: "Writing peaks", x: 681, y: 219, at: 0.76 },
  { label: "IELTS summit", x: 700, y: 58, at: 0.97 },
];

/**
 * Learning world: the existing island illustration with parallax layers, a character walking the route as you
 * scroll (MotionPathPlugin, loaded on demand) and checkpoint pins that pop as it passes. One optional WebGL
 * canvas adds fireflies and drifting clouds on capable devices. Without JS: the island, pins and route as a still.
 */
export function World({ points }: { points: string[] }) {
  return (
    <section id="world" className="scroll-mt-16 overflow-hidden bg-void text-white">
      <div className="mx-auto grid max-w-[1180px] items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.3fr)] lg:py-28">
        <div>
          <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.14em] text-white/80">
            <span className="h-[3px] w-5 rounded bg-red" aria-hidden /> Learning world
          </div>
          <h2 className="mt-2 font-display text-[32px] font-extrabold leading-tight tracking-[-0.02em] sm:text-[40px]">Your progress is a journey across one island.</h2>
          <p className="mt-4 max-w-md text-[16px] leading-relaxed text-white/75">
            Reading jungle, Listening coast and Writing peaks, with Vocabulary, Typing and the Library on the way. Your character moves only when you finish real tasks, and the summit is your IELTS result.
          </p>
          <ul className="mt-6 space-y-2 text-[14.5px] text-white/85">
            {points.map((t) => (
              <li key={t} className="flex items-center gap-2">
                <Map size={15} className="shrink-0 text-red" aria-hidden /> {t}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative" data-world>
          {/* parallax layers: a red glow far behind, soft cloud banks in front */}
          <div data-world-back className="pointer-events-none absolute -inset-[10%] bg-[radial-gradient(closest-side,rgb(237_21_21/0.3),transparent)]" aria-hidden />
          <div data-world-front className="pointer-events-none absolute inset-0 z-10" aria-hidden>
            <span className="absolute -left-[8%] bottom-[6%] h-[18%] w-[38%] rounded-full bg-white/10 blur-2xl" />
            <span className="absolute -right-[6%] top-[4%] h-[14%] w-[30%] rounded-full bg-white/10 blur-2xl" />
          </div>
          <div className="relative" data-world-stage>
            <div data-world-island>
              <Image src="/world/grand-island-800.webp" alt="The Founders learning world island" width={800} height={566} sizes="(max-width: 1024px) 100vw, 680px" className="relative h-auto w-full select-none" draggable={false} />
            </div>
            <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1000 707" aria-hidden>
              <path d={WORLD_PATH} fill="none" stroke="rgb(255 255 255 / 0.55)" strokeWidth="3" strokeDasharray="2 10" strokeLinecap="round" />
              <path data-world-trail d={WORLD_PATH} fill="none" stroke="#ed1515" strokeWidth="4" strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset="0" />
            </svg>
            {PINS.map((p) => (
              <span key={p.label} data-pin data-at={p.at} className="absolute -translate-x-1/2 -translate-y-full" style={{ left: `${p.x / 10}%`, top: `${(p.y / 707) * 100}%` }}>
                <span className="l-pin flex flex-col items-center">
                  <span className="whitespace-nowrap rounded-md bg-void/90 px-2 py-1 text-[11px] font-bold text-white shadow-[0_8px_20px_-8px_rgb(0_0_0/0.8)] ring-1 ring-white/15 sm:text-[12px]">{p.label}</span>
                  <span className="mt-1 h-3 w-3 rounded-full border-2 border-white bg-red shadow-[0_0_0_4px_rgb(237_21_21/0.3)]" />
                </span>
              </span>
            ))}
            <img data-walker src="/world/avatar-boy.webp" alt="" width={56} height={174} className="absolute w-[5.6%] min-w-7 origin-bottom drop-shadow-[0_6px_6px_rgb(0_0_0/0.45)] [translate:-50%_-100%]" style={{ left: "26.2%", top: "31%" }} aria-hidden />
            <div data-world-fx className="pointer-events-none absolute inset-0" aria-hidden />
          </div>
        </div>
      </div>
    </section>
  );
}
