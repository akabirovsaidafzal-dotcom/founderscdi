# GLASS: Founders' Liquid Glass, and what the web can and can't do

Component: `src/components/ui/glass.tsx` (`<GlassSurface>`, `<GlassDefs>`). Styles: `src/app/globals.css` (`@layer components`, "Liquid glass").

## Where it is used
| Surface | Variant | Notes |
|---|---|---|
| Student top bar (nav) | live blur | Slims from 64 to 48 px on scroll (spring curve); the rim highlight moves with scroll |
| Map: "Whole map / Focus next step" control | flat | Floating control over the map |
| Map: Continue card (today, next step, ring, streak, milestone) | live blur | Overlaps the map's bottom edge; the map tints it |
| Map: Vocabulary / Typing / Library landmarks | flat | Small and numerous, so no live blur |
| Map: toast ("Checkpoint reached", "Welcome back…") | live blur, dark tint | |
| Plan page: Today card | live blur | |
| Plan page: "Adjust my plan" | solid card that **morphs** (spring layout) from a button into a sheet | |

**Never on:** reading passages, questions, answer options or typing areas. Those stay on solid, high-contrast surfaces. Exam screens don't use the component at all.

**Live blurs on screen at once: 2 measured on the map page** (top bar and Continue card; cap is 3). The flat variant gives small surfaces the same look with no backdrop blur.

## What was matched from Apple's Liquid Glass (iOS 26 / macOS 26)
| Apple behaviour | On the web here |
|---|---|
| Frosted, content-aware material | `backdrop-filter: blur(18px) saturate(1.7)` with a brand-white fill; content behind tints it (the map's sea shows through the Continue card) |
| Lensing/refraction at the edges | SVG `feDisplacementMap` (`#fcdi-lens`) applied through `backdrop-filter: url()` on **Chromium only** (Chrome, Edge, Opera, Samsung Internet), and not on low-end devices (≤ 4 cores) |
| Specular rim that reacts to the device | A highlight following the **pointer** (`--gx`/`--gy`) and **scroll** (top bar); plus a 1 px gradient rim |
| Adaptive light/dark | Day and night tints follow the app theme; a dark variant for toasts |
| Soft, layered shadow | 3-layer shadow plus an inner top highlight |
| Fluid morphing with springs | Plan "Adjust" button → sheet (layout spring); nav bar shrinking on scroll; map camera spring to the next step |

## What the web cannot do (don't assume parity)
- **True refraction everywhere:** `backdrop-filter: url(#svg)` works only in Chromium. **Safari and Firefox get frosted glass without lensing** (same hierarchy, same colours).
- **Device tilt (gyroscope):** not used. iOS asks permission for motion sensors on every visit, which is wrong for a study app. The highlight follows the pointer and scroll instead.
- **Real-time sampling of the content behind to pick a tint:** browsers don't expose the backdrop's colours. The tint follows the app's day/night theme, not each pixel.
- **Apple's metaball "blobbing" between separate controls:** approximated with spring layout morphs; no goo-merging of separate buttons.
- **System-level performance:** Apple renders glass on the GPU compositor; on the web every live blur costs paint time. Hence the cap and the flat variant.

## Accessibility and fallbacks
- `prefers-reduced-transparency: reduce` → solid card, no blur, no highlight.
- `prefers-contrast: more` → solid card with an ink border, no highlight or rim.
- `prefers-reduced-motion` → no camera spring, no pulsing ring, no pointer highlight updates.
- **WCAG AA at the worst-case background** (glass over the darkest brand colour #1F2023):

| Text | Glass | Ratio | AA |
|---|---|---|---|
| Ink #1F2023 | light (72 % white) → #C0C1C1 | **9.0 : 1** | ✅ |
| Ink-soft #3A3B40 (used for "muted" text inside glass) | light | **6.2 : 1** | ✅ |
| Muted grey #6B6A70 | light, 62 % (first version) | 2.3 : 1 | ❌ **fixed:** muted becomes ink-soft inside glass, and the fill went 62 → 72 % |
| Paper #F7F6F4 | night (80 % #2C2D31) over white | **6.7 : 1** | ✅ (was 4.3 : 1 at 66 %, fixed) |
| White | dark toast (72 % ink) over white | **6.4 : 1** | ✅ |
| White on brand red #ED1515 (primary buttons; existing brand style) | n/a | 4.45 : 1 | ⚠️ just under 4.5 for normal-size text. This is site-wide and pre-existing; the bold 15 px labels pass the 3:1 large-text rule only if counted as large (they are not). Flagged, not changed: it's a brand decision. |

## Performance (measured, `platform-review/tools/throttle.cjs`, local **dev** build, map page while scrolling)
| | 1× CPU | 6× CPU |
|---|---|---|
| 1440 px, lens on | 48 fps | 23 fps (worst frame 650 ms) |
| 390 px, lens on | 52 fps | 19 fps (worst frame 500 ms) |
| 390 px, lens off | 49 fps | 12 fps |

The lens is not the bottleneck (turning it off didn't help). At 6× the dev build drops below 30 fps while scrolling, but development mode is much slower than production. **Re-measure on a production build (`next build && next start`) before shipping.** If it is still low, the next step is to drop the top bar to the flat variant on low-end devices.
