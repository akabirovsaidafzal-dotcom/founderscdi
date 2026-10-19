# Founders UI

The design system for every Founders project. Component conventions come from
[coss ui](https://coss.com/ui), [shadcn/ui](https://ui.shadcn.com) and [HeroUI](https://heroui.com).
Colours come only from [foundersenglishschool.uz](https://foundersenglishschool.uz).

Source of truth in code: `src/app/globals.css` (tokens) and `src/components/ui.tsx` (primitives).

## 1. Colour

Only these ten colours. Opacity variants of them (`ink/10`, `red/40`) are allowed. Nothing else.
Tailwind's default palette is switched off (`--color-*: initial`), so `bg-green-500` and similar render nothing.

| Token | Hex | Use |
|---|---|---|
| `red` | `#ED1515` | Primary actions, current step, brand accent |
| `red-deep` | `#C70F0F` | Primary hover, errors, destructive |
| `ink` | `#1F2023` | Text, dark surfaces, success/done |
| `ink-soft` | `#3A3B40` | Secondary text, secondary dark fills |
| `mute` | `#6B6A70` | Hints, captions, placeholders, inactive |
| `paper` | `#F7F6F4` | Page background |
| `paper-deep` | `#EEECEA` | Subtle fills, secondary buttons, tracks |
| `line` | `#E2DFDB` | Borders, dividers, inputs |
| `blush` | `#F6DCD6` | Soft accent fills, highlights, warnings |
| `card` | `#FFFFFF` | Cards, inputs, popovers |

Semantic roles (shadcn names): `background` paper · `foreground` ink · `primary` red · `secondary` paper-deep ·
`accent` blush · `destructive` red-deep · `border`/`input` line · `ring` red at 35 %.

**Answer-state exception.** Wherever a student checks answers (test review, PDF analysis, quizzes, flashcards, drills), three extra colours are used so states can't be confused:
correct `ok` #15803D on `ok-bg` #DCFCE7 · not answered `skip` #A16207 on `skip-bg` #FEF9C3 (line #FACC15) · wrong `bad` #C70F0F on `bad-bg` #FDE4E4.
Outside answers they appear only as small status badges (green = done/published, yellow = pending).

Other states use the palette: **warning** red-deep on blush, **error** red-deep, **info** ink-soft on paper-deep.
Skills: reading ink · listening ink-soft · writing red-deep · speaking red.

## 2. Type

- Body: **Onest**. Headings and numbers: **Manrope**, `-0.02em` tracking.
- Sizes: 12 caption · 13–14 body/UI · 15 lead · 18–20 card title · 28–32 page title.
- Weights: 500 body emphasis, 600 controls, 700–800 headings.
- Numbers use `tabular-nums`.

## 3. Shape

Base radius `--radius: 10px` (coss/shadcn).

| Class | px | Use |
|---|---|---|
| `rounded-md` | 8 | Small chips, kbd, inner elements |
| `rounded-lg` | 10 | Buttons, inputs, selects, tabs |
| `rounded-xl` | 12 | Menus, toasts, small panels |
| `rounded-2xl` | 16 | Cards |
| `rounded-3xl` | 20 | Hero panels, maps, modals |
| `rounded-full` | — | Pills, badges, avatars |

## 4. Elevation

Hairline border first, soft ink shadow second. No coloured glows.
`shadow-xs` controls and cards · `shadow-card` raised cards · `shadow-pop` popovers, modals.
Primary buttons carry a 1px inner top highlight (`inset 0 1px 0 white/16%`, from coss).

## 5. Controls

| Size | Height | Padding | Text |
|---|---|---|---|
| sm | 32 | 12 | 13 |
| md (default) | 36 | 16 | 14 |
| lg | 44 | 20 | 15 |

Button variants: `primary` (red), `dark` (ink), `outline` (card + line + shadow-xs), `ghost`, `soft` (paper-deep), `danger` (blush + red-deep).
Press feedback: `scale(0.98)` (HeroUI). No hover lift.
Inputs: 40px high, `rounded-lg`, `border-input`, card fill, `shadow-xs`.
Focus (all interactive elements): 3px ring in `ring` colour (shadcn); border turns `red/60`.
Disabled: 50 % opacity, no pointer events.

## 6. Layout and spacing

4px grid. Card padding 20 (mobile 16). Gaps 8 / 12 / 16 / 24. Page gutter 16 on mobile.
Content max width 1200. Touch targets at least 32px.

## 7. Motion

150–200ms, ease-out, transform and opacity only. Every animation has a `prefers-reduced-motion` fallback.

## 8. Copy

Short and direct. Label what a thing is; don't explain how the product works.
No filler subtitles, no "This helps you…", no sentences repeating the heading.
One line of helper text at most, and only where a student could get it wrong.
