# UI / functional audit (branch `final-audit`, 2026-12-18)

Scope: steps 4–6 of the brief: click-everything functional check, micro-animations, general UI/UX review.
Steps 1–3 (dark mode for every portal, vocabulary multi-select, fullscreen) were not part of the brief
handed over in this session, so they are listed under **Questions** rather than guessed at.

## How it was checked

* **Crawl, all three roles** (local dev server, embedded PGlite DB): signed in as a student (`FC10035`), a teacher
  (`madina01`) and the admin (`superadmin`), then followed every in-scope link breadth-first:
  173 pages at 1440×900 and again at 375×812 (phone). Per page: HTTP status, console errors and warnings,
  page errors, failed requests, `#` / empty links, buttons with no handler (React props inspected), controls
  with no accessible name, images with no `alt`, form fields with no label, sideways overflow, clipped text,
  tap targets under 32 px.
* **Click sweep**: on 34 main pages every visible, non-destructive button was pressed (destructive or
  submitting ones skipped by label), watching for errors after each click and closing with Escape.
* **Role guards, refresh and history**: anonymous, student, teacher and admin sessions opening each other's
  routes; a deep link reloaded; back / forward after full-page and client-side navigation.
* **Repeatable**: `e2e/smoke.spec.ts` (new) runs the page sweep per role, the role guards, deep-link refresh,
  back / forward and the theme toggle. `npm run test:e2e -- e2e/smoke.spec.ts`.

Results in short: no 404s, no dead buttons, no `#` links, no sideways overflow on phones, role protection
holds everywhere. The issues below are what was found.

## Issues

| # | Area | Issue | Status |
|---|---|---|---|
| 1 | Admin › News / Library editor | Cover pictures hosted on another site (foundersenglishschool.uz) didn't show in the editor and logged CORS errors: the preview always loaded them with `crossOrigin="anonymous"` (needed to make the blur placeholder), and that host sends no CORS headers. | **Fixed**: on a CORS failure the preview reloads plainly (no blur copy); a link that really is broken now says so. `admin/content/cover-field.tsx` |
| 2 | Teacher › Students, Admin › Students | Search box and filter dropdowns had no label (placeholder only / none). | **Fixed**: `aria-label`s, search inputs are `type="search"`. |
| 3 | Admin › Rewards | Existing-reward fields (title, cost, description, stock, limit) had no labels. | **Fixed**: `aria-label`s. |
| 4 | Admin › Mock sessions | "Extra session" form: five unlabelled fields (a bare `10:00` / `13:00` gave no hint which was which). | **Fixed**: visible labels (Date, Start, End, Location, Capacity). |
| 5 | Register / Profile forms | No upper length limits: name, phone and password accepted any length; profile saved any phone text, any date string and any band. | **Fixed**: name ≤ 80, phone ≤ 25 + format, password ≤ 72 (bcrypt limit) on server and in the fields; profile checks phone, exam date and band 4.0–9.0 with clear messages. |
| 6 | Student › My plan | With no plan yet the page had no heading at all (empty state only). | **Fixed**: "My plan" page header. |
| 7 | Admin (several) | Small controls under 44 px: Suspend, Unpublish, Delete word, Remove option. | **Fixed**: invisible 44 px hit area (`hit-44`), same look. |
| 8 | Student › Exam mocks (phone) | Calendar event labels truncated to a single letter in ~45 px day cells, and the link was 26×20 px. | **Fixed**: on phones events are coloured bars (legend below explains them), the whole day cell is the tap target, the label is read out. |
| 9 | Student header (night mode, also in day) | The glass header showed a bright 1 px frame on all four sides: the glass rim highlight (`.glass::after`) is drawn around the whole element. | **Fixed**: `.glass-bar` keeps only the bottom edge. |
| 10 | Keyboard focus | The global focus ring was a box-shadow that also forced `border-radius: 6px`, so round and pill buttons turned square when tabbed to; any element with its own shadow lost the ring. | **Fixed**: outline that follows each control's radius (text fields keep their soft ring). |
| 11 | Seat picker (register, rewards) | three.js warning: `PCFSoftShadowMap has been removed`. | **Fixed**: `PCFShadowMap` (what three.js was already falling back to). |
| 12 | Seat picker | Chrome warning "GPU stall due to ReadPixels" from the 3D room. | Not fixed: driver-level performance notice from WebGL, not an app error; no visible effect. |
| 13 | Local data | Admin › test preview: an MP3 on `api.founderscdi.uz` is blocked (ORB) locally. | Not fixed: the local copy of the database points at production files; works on the live site. |
| 14 | Dev only | Signed-in teacher or admin opening `teacher.localhost:3100/student` loops (`ERR_TOO_MANY_REDIRECTS`). Next.js rewrites a redirect to `localhost:3100` into a relative `/student` because the internal request URL is also `localhost:3100`. | Not fixed: cannot happen in production (`founderscdi.uz` ≠ the portal host). Noted in case someone tests locally. |
| 15 | Hidden file inputs | Upload buttons use a hidden `<input type=file>` with no label. | Not fixed: the visible button is labelled and is what users and screen readers reach; the input is never focusable. |
| 16 | Inline text links | Links like "All news", "Rewards →", "Privacy Policy" are under 44 px tall. | Not changed: inline text links are exempt (WCAG 2.5.8); enlarging them would change the typography. |

## Interaction system (step 5)

One set of tokens in `globals.css` ("interaction system"), used everywhere:

* Durations 150 / 200 / 250 ms, `cubic-bezier(0.22, 1, 0.36, 1)` and a small spring-back curve for presses.
* **Buttons** (`Button`, `LinkButton`, `buttonClass`, 198 uses): 1 px hover lift, red bloom + light sweep on primary,
  ink glow on dark, soft lift shadow on outline; press scales to 0.97 and springs back; disabled buttons don't move.
* **Other buttons / tabs / role=button**: the same press feel, except inside the exam screen (keeps the real CDI look)
  and where a component already had its own press scale.
* **Cards** (`.lift`, `.card-link`): hover lift + shadow; **selected states**: ticks and dots pop in (answer options,
  plan wizard multi-select, sign-up toggles, icon picker, AI checking steps); **tabs**: the active pill settles in.
* **Menus / dialogs**: fade + scale in (`.pop-enter`, `.sheet-enter`, `.backdrop-enter`); motion/react panels keep theirs.
* **Fields**: border and focus ring fade instead of snapping. **Focus-visible** outline in Founders red (light red at night).
* Glows and shadows are tuned per theme (night mode: stronger red bloom, darker drops).
* Transform / opacity only; `prefers-reduced-motion` switches all of it off.

Already in place and kept: route fade (`template.tsx`), sliding sidebar highlight, notification dropdown, page `rise`.

## Questions

1. **Steps 1–3**: this session received the brief from step 4 onward. The final output asks for the root cause of the
   *vocabulary multi-select* bug and the *fullscreen* bug, and for dark-mode before/after shots of the teacher panel,
   admin panel, account creation and the plan wizard's Vocabulary step. Dark mode currently exists only in the student
   area (teacher and admin have no toggle), and in this check the plan wizard's multi-select chips toggled correctly.
   Please send steps 1–3 (or describe the two bugs) so they can be reproduced and fixed rather than guessed.
2. **Staff dark mode**: should teacher and admin get the same day/night toggle as students? It is a larger change
   (every staff screen's colours), so it was not started without a decision.

## Files changed

`src/app/globals.css`, `src/components/ui.tsx`, `src/components/choice.tsx`, `src/components/shell.tsx`,
`src/components/calendar.tsx`, `src/components/level-picker.tsx`, `src/components/writing/ai-checking.tsx`,
`src/components/seat-picker-3d/buildRoom.ts`, `src/app/(auth)/actions.ts`, `src/app/(auth)/login/auth-panel.tsx`,
`src/app/student/profile/actions.ts`, `src/app/student/profile/forms.tsx`, `src/app/student/plan/page.tsx`,
`src/app/onboarding/wizard.tsx`, `src/app/teacher/students/page.tsx`, `src/app/admin/students/page.tsx`,
`src/app/admin/rewards/page.tsx`, `src/app/admin/sessions/page.tsx`, `src/app/admin/teachers/page.tsx`,
`src/app/admin/content/page.tsx`, `src/app/admin/content/cover-field.tsx`, `src/app/admin/content/study-pack-editor.tsx`,
`src/app/admin/tests/classic/editor.tsx`, `src/app/admin/vocabulary/page.tsx`, `src/app/admin/vocabulary/unit-details.tsx`,
`e2e/smoke.spec.ts` (new). No backend or database schema changes.
