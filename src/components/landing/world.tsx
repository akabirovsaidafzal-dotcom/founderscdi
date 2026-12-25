/* eslint-disable @next/next/no-img-element */
import { Map } from "lucide-react";
import { Eyebrow, Title } from "./heading";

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
 * scroll (MotionPathPlugin, loaded on demand) and checkpoint pins that pop as it passes. On capable devices the island
 * itself becomes an image plane on the page's one 3D canvas (a gentle wave, a ripple under the cursor). Without JS: the island, pins and route as a still.
 */
export function World({ points }: { points: string[] }) {
  return (
    <section id="world" className="scroll-mt-16 overflow-hidden bg-void text-white">
      <div className="mx-auto grid max-w-[1360px] items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.35fr)] lg:py-32">
        <div>
          <Eyebrow dark>Learning world</Eyebrow>
          <Title className="l-title-md">Your progress is a journey across one island.</Title>
          <p data-r="" className="mt-5 max-w-md text-[17px] leading-relaxed text-white/75">
            Reading jungle, Listening coast and Writing peaks, with Vocabulary, Typing and the Library on the way. Your character moves only when you finish real tasks, and the summit is your IELTS result.
          </p>
          <ul className="mt-6 space-y-2 text-[14.5px] text-white/85">
            {points.map((t, i) => (
              <li key={t} data-r="" style={{ ["--i" as string]: i }} className="flex items-center gap-2">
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
              <img
                src="/world/grand-island-hd-1600.webp"
                srcSet="/world/grand-island-hd-1000.webp 1000w, /world/grand-island-hd-1600.webp 1600w"
                sizes="(max-width: 1024px) 100vw, 860px"
                alt="The Founders learning world island"
                width={1600}
                height={1131}
                loading="lazy"
                decoding="async"
                className="relative h-auto w-full select-none"
                draggable={false}
                data-3d-quad="/world/grand-island-hd-1600.webp"
              />
            </div>
            <svg className="absolute inset-0 z-[6] h-full w-full" viewBox="0 0 1000 707" aria-hidden>
              <path d={WORLD_PATH} fill="none" stroke="rgb(255 255 255 / 0.55)" strokeWidth="3" strokeDasharray="2 10" strokeLinecap="round" />
              <path data-world-trail d={WORLD_PATH} fill="none" stroke="#ed1515" strokeWidth="4" strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset="0" />
            </svg>
            {PINS.map((p) => (
              <span key={p.label} data-pin data-at={p.at} className="absolute z-[6] -translate-x-1/2 -translate-y-full" style={{ left: `${p.x / 10}%`, top: `${(p.y / 707) * 100}%` }}>
                <span className="l-pin flex flex-col items-center">
                  <span className="whitespace-nowrap rounded-md bg-void/90 px-2 py-1 text-[11px] font-bold text-white shadow-[0_8px_20px_-8px_rgb(0_0_0/0.8)] ring-1 ring-white/15 sm:text-[12px]">{p.label}</span>
                  <span className="mt-1 h-3 w-3 rounded-full border-2 border-white bg-red shadow-[0_0_0_4px_rgb(237_21_21/0.3)]" />
                </span>
              </span>
            ))}
            <img data-walker src="/world/avatar-boy.webp" alt="" width={56} height={174} className="absolute z-[6] w-[5.6%] min-w-7 origin-bottom drop-shadow-[0_6px_6px_rgb(0_0_0/0.45)] [translate:-50%_-100%]" style={{ left: "26.2%", top: "31%" }} aria-hidden />
          </div>
        </div>
      </div>
    </section>
  );
}
