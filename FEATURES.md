# FEATURES — what actually exists (audited 27 Oct 2026)

Status key: **working** = in the app and exercised in this audit · **partial** = works with a known gap · **missing** = not built.
"Map" = reachable from the Learning World map; "Nav" = in the student sidebar.

## Features on the requested list

| Feature | Route | Status | Map | Nav | Owner file(s) |
|---|---|---|---|---|---|
| Vocabulary: word lists, flashcards, spaced repetition, review queue | `/student/vocabulary`, `/student/vocabulary/[slug]` | **working**. Leitner boxes 0–5 (1/2/4/7/14 days), due queue on the vocabulary page | ✅ landmark + plan tasks | ✅ | `app/student/vocabulary/*`, `components/vocab/studio.tsx`, `app/api/vocab/route.ts`, `lib/srs.ts` |
| Typing: speed, accuracy, errors | `/student/typing` | **partial**. WPM, accuracy, a total error count and WPM history work; **errors by letter/word are not tracked** (gap) | ✅ landmark + plan tasks | ✅ | `app/student/typing/*`, `components/typing.tsx`, `app/api/typing` |
| Library: reading materials, searchable, filter by level/topic | `/student/library`, `/student/library/[id]` (+ `/write` essays) | **partial**. Search (`?q=`) and type filter (`?k=` article/video/podcast/essay), study pack, Task 2 essay writer with AI check; **no level or topic filter yet** (items do store `level` and `skills`, so it is a UI gap) | ✅ landmark + plan tasks | ✅ | `app/student/library/*`, `lib/convert/ai-convert.ts` |
| Reading | `/student/tests?skill=reading`, drills `/student/drills/[category]` | **working** | ✅ Reading Jungle | ✅ (Tests) | `app/student/tests/*`, `lib/tests/*` |
| Writing | `/student/tests?skill=writing`, Library essays | **working** | ✅ Writing Peaks | ✅ (Tests) | `app/student/tests/*`, `lib/writing.ts` |
| Listening | `/student/tests?skill=listening` | **working** | ✅ Listening Coast | ✅ (Tests) | `app/student/tests/*` |
| Personalized Plan | `/onboarding`, `/student/plan`, map | **working (new engine)**. See below | ✅ next-step node + Continue card | ✅ My plan | `lib/planner.ts` (engine), `lib/plan.ts` (data), `app/onboarding/*`, `app/student/plan/*` |

### Personalized Plan: what was built (spec, then implementation)
1. **User story:** as a student (often a minor) I answer at most 5 short, skippable screens and get a daily plan that fits my time, explains every task and adapts when I miss days.
2. **Inputs:** track (IELTS band / general English / school exam), target band, exam date or weeks available, daily time (10/20/40/60), a 12-question adaptive placement check (Reading, Listening, Writing, Vocabulary; skippable), weakest area, study days.
3. **Engine (`lib/planner.ts`, pure, no AI):** weekly minutes are split across Vocabulary, Reading, Listening, Writing, Typing and Library by gap-to-target × weakest area × days left. Every area gets a minimum slice, and typing and the library pause in the last 14 days. Days add up exactly to the budget, in 5–20 min tasks. Vocabulary reviews always come first. Every task carries a one-line "why".
4. **Adaptive:** `maybeReplan` runs when the map or plan opens. If 2 or more study days were missed, or a measured band moved by 0.5 or more, the rest of the plan is rebuilt from today with the same end date. Copy is guilt-free ("Welcome back!…"), and nothing is deleted: missed tasks become `skipped`, replaced tasks are marked and hidden.
5. **States:** no plan (CTA to build it), today in progress, all done for today, re-planned notice. The placement check covers no-voice browsers (text fallback) and skipping.
6. **Data model:** no new tables. The questionnaire (`plans.questionnaire` JSON) gains `track`, `weeks`, `placement` (4 numbers) and `weakest`. Tasks stay in `plan_tasks`.
7. **Privacy:** only the choices, the four level estimates and the plan are stored, on the existing account. No answers, no recordings, no third parties. This is stated on the last onboarding screen and in the placement check.
8. **Map:** today's tasks as a path of stops, a progress ring, the streak, the next step with its "why", and the vocabulary milestone ("Band 7.0 vocabulary (C1): x%").
9. **Plan screen:** the Today card (ring, streak, next and why, milestone), this week, reports, and **Adjust my plan** (minutes, days, weakest area). The adjustment rebuilds in place and keeps finished work.
10. **Tests:** `npm test` gives 13 planner tests and 4 data-safety tests against a real migrated database. Persona plans are in `../platform-review/PLAN-PERSONAS.md`.

## Gaps on the requested list (not built in this pass)

- **Typing errors by letter/word:** the typing screen counts errors but does not store which keys or words. Needs a per-key error map in `typing_results` plus a heat-map view.
- **Library level/topic filter:** the data is there (`library_items.level`, `skills`); the list page only filters by type. Needs filter chips and query params.

## Features found that are NOT on the list (all working unless noted)

| Feature | Route | Notes |
|---|---|---|
| Dashboard | `/student` | Today's plan tasks, assignments, streak heat-map |
| Exam mocks (full CDI mock exams) | `/student/mocks`, `/exam/[attemptId]` | Timed, full-screen, tab-lock |
| Sunday mock registration (seat booking) | `/student/register` | Live seat board, Telegram notifications |
| History of tests + answer analysis | `/student/history`, `/student/history/[id]` | Evidence highlighting in passages |
| Progress tracker and reports | `/student/progress` | Band trends per skill; PDF reports (`/api/reports`) |
| Question-type drills | `/student/drills/[category]` | Used by the plan |
| Rewards / IELTSPoints | `/student/rewards` | Points ledger and redemptions |
| VIP tier | `/student/vip` | Locks some tests and vocabulary topics |
| News | `/student/news`, `/news` | Import from foundersenglishschool.uz |
| Profile and character (avatar) | `/student/profile`, `/student/world/avatar` | Boy/girl character on the map |
| Teacher portal | `/teacher/*` | Students, assignments, writing feedback, reports |
| Admin portal | `/admin/*` | Test bank, Classic editor, converter, vocabulary studio, content, settings, audit |

## Shared systems: honest status

| System the brief refers to | Status in this repo |
|---|---|
| i18n / locale files | **missing.** The app is English-only; there are no locale files. "All languages" therefore means English today. A translation layer would be a separate project (strings are inline in components). |
| `motion.ts` | **missing** as a file. Motion uses the `motion` package inline (springs and custom curves). New work follows the same pattern. |
| `<GlassSurface>` | **built in this pass**: `components/ui/glass.tsx` (see `GLASS.md`). |
| Audio module | **missing.** There is no UI sound system. Pronunciation uses the browser voice (`components/vocab/ipa.tsx`); the placement check uses the same. New features therefore have no UI sounds; adding them needs an audio module first. |
