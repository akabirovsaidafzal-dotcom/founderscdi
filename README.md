# Founders CDI — IELTS platform

The new **founderscdi.uz**: a computer-delivered IELTS practice platform for Founders English School,
with three dashboards (Student, Teacher, Admin) on one Postgres database.

Built with Next.js 16 (App Router), React 19, Tailwind CSS 4, Drizzle ORM + Postgres, `@react-pdf/renderer`.

---

## What's inside

**Student**
- Animated sign-in (the original login video + a light 3D Listening / Reading / Writing scene). Founders students sign in with **full name + teacher**; anyone can also use their **Student ID (FC10001…)**, username or phone. Registration takes one screen and gives an ID immediately.
- Onboarding questionnaire → **personal plan** (rules-based, every task explains *why*), daily / weekly / monthly reports, growth shown as “≈ +0.5 in Reading” only when there is enough evidence.
- **Tests**: Listening / Reading / Writing, each as full test, single passage / part / task — unlimited attempts, nothing ever disappears. Focus drills by question type.
- **Real-IELTS exam interface**: split passage/questions with draggable divider, question navigator, review flags, highlight + notes, text size & contrast settings, server-synced timer that never pauses, autosave, **auto-submit when time ends**, full-screen lock with a “leaving scores 0” warning.
- **Exam mocks**: restricted full mocks (L → R → W) that open only when assigned, calendar, countdown, last-mock explanation.
- **Analysis**: band, “why this score”, accuracy by question type, answer review with evidence sentences highlighted in the passage, key words underlined, explanations; remedial drills for weak types; **PDF download — clean or with full analysis**, Founders-branded cover.
- History of tests, progress tracker (section trends + question-type matrix), mistake bank.
- Vocabulary: 20 IELTS topics × flashcards / definitions + Uzbek & Russian translations / word-in-context; sentence writing with an IELTS-style estimate; tracker; unit PDFs.
- Typing practice on 20 model essays (Bands 6–9) with WPM, accuracy and C1 verbs.
- Library (articles, videos & podcasts, sample essays), Sunday mock registration with live seats, IELTSPoints & rewards (free IELTS seat at 1,000).

**Teacher** — overview with a prioritised action list, students (bands, trends, flags), full student profile (progress, plan editor, results, writing, vocab/typing, points, teacher history), assignments & exam-mock scheduling (repeat weekly, duplicate as template), writing assessment (4 criteria, AI estimate kept separate), reports + PDF/CSV export.

**Admin** — analytics, students (create, bulk CSV import, suspend, reset password, CSV export), staff & roles, **test bank** (versioned builder with drag-and-drop, live validation, preview, autosave, publish; bulk import of old-platform JSON / CSV / Excel; media health check; uploads), library, vocabulary & typing editor, Sunday sessions (atomic seat allocation, waiting list, attendance, Telegram log + retry), rewards & redemptions, settings, audit log.

---

## Run locally

```bash
npm install
npm run setup     # creates the local database (embedded PGlite in ./.data) and seeds it
npm run dev       # http://localhost:3000
```

Staff accounts: see *Staff sign-in* below. The demo student is `aziza` / FC10001.
No Postgres install is needed locally.

---

## Deploy to Vercel

1. **Database** — create a Postgres database (Vercel → Storage → *Neon Postgres*, or Supabase / Neon directly). Copy its connection string.
2. **File storage** — Vercel → Storage → *Blob* → connect it to the project (adds `BLOB_READ_WRITE_TOKEN`). Needed to upload listening audio, images and library files from the admin panel.
3. **Import the project** in Vercel and set **Root Directory = `platform`**.
4. **Environment variables** (Production): see `.env.example`
   - `DATABASE_URL` — the Postgres connection string
   - `AUTH_SECRET` — a long random string (`openssl rand -base64 32`)
   - `SEED_ADMIN_PASSWORD`, `SEED_STAFF_PASSWORD` — first-deploy passwords (change them after signing in)
   - `TELEGRAM_BOT_TOKEN` — create a bot with @BotFather and add it as an **admin** of the `@FOUNDERS_IELTS_REGISTRATION` channel/group
   - `CRON_SECRET` — any random string (protects the daily job)
   - optional later: `WRITING_AI_ENDPOINT`, `WRITING_AI_KEY`
5. Deploy. The build runs `db:migrate` and `db:seed` automatically (idempotent — safe on every deploy), then `next build`.
6. Point **founderscdi.uz** at the Vercel project (Settings → Domains).

The daily cron (`vercel.json`) runs at 08:00 Tashkent: auto-submits abandoned attempts, retries Telegram, creates Sunday sessions, sends reminders and weekly/monthly reports.

### Staff sign-in
Staff open **/staff** (or the “Staff sign-in” link under the student form), choose **Administrator / Teacher / Content creator**, and sign in on that role’s own page:

| Role | Page |
|---|---|
| Admin | `/staff/admin` |
| Teacher | `/staff/teacher` |
| Creator | `/staff/creator` |

Staff logins and first passwords are set in `scripts/seed.ts` (`staffLoginsV2`, override with `STAFF_ADMIN_PASSWORD`, `STAFF_TEACHER_PASSWORD`, `STAFF_CREATOR_PASSWORD`). They are never shown on any page. Change them after the first sign-in. The student form only accepts student accounts.

Each browser tab must sign in on its own (`src/components/tab-lock.tsx`); signing in on one tab does not unlock other open tabs.

### Separate sites for staff
One deployment serves four websites — each with its own sign-in and look:

| Site | Who |
|---|---|
| `founderscdi.uz` | students |
| `admin.founderscdi.uz` | admins (console) |
| `teacher.founderscdi.uz` | teachers |
| `studio.founderscdi.uz` | content creators |

In Vercel → Settings → **Domains**, add all four to this project; at your DNS provider add a CNAME for `admin`, `teacher` and `studio` pointing to `cname.vercel-dns.com`. Locally use `admin.localhost:3000`, `teacher.localhost:3000`, `studio.localhost:3000`.

### Login page images
Every image in `public/login/` (PNG/WebP with transparent background works best) floats around the login video, in file-name order. Replace or add files and redeploy.

### ⚠️ Listening audio must be re-uploaded
The 60 tests were imported from the old platform export. **18 of the 20 listening recordings (and 2 images) no longer exist on `api.founderscdi.uz`** (they return 404).
After deploying: Admin → Test bank → **Check media now** lists every broken file; open each test → *Test details* → **Upload** the MP3 → **Publish**.

---

## Adding content (no code needed)

- **Tests**: Admin → Test bank → *New test* (builder) or *Bulk import* (`.json` from the old platform, `.csv` / `.xlsx` one row per question — sample file on the import page). Problems are listed with how to fix them; only valid tests can be published. Publishing creates a new version; old attempts keep theirs.
- **Exam mocks**: Teacher/Admin → Assignments & mocks → *Schedule exam mock*. Mark a test *Mock only* in the bank to keep it out of free practice.
- **Vocabulary / typing / library**: Admin → Vocabulary & typing, Admin → Library (CSV bulk upload supported).

## Writing AI (later)
Set `WRITING_AI_ENDPOINT` to any HTTPS service that accepts
`POST { taskNumber, prompt, essay, minWords }` and returns `{ ta, cc, lr, gra, feedback, comments?, targets? }`.
AI results are stored separately from teacher grades and always labelled as estimates. Until then, writing goes to the teacher review queue.

## Useful scripts
| | |
|---|---|
| `npm run setup` | migrate + seed (local or `DATABASE_URL`) |
| `npm run db:generate` | create a migration after editing `src/lib/db/schema.ts` |
| `npm run tests:convert` | re-convert `content/legacy/**` (old export) into `content/tests/*.json` |
| `npm run typecheck` / `npm run lint` | checks |

## Project map
```
content/            seed content: converted tests, legacy export, vocabulary, typing essays, drills, C1 verbs
drizzle/            SQL migrations
scripts/            migrate, seed (+ demo), legacy converter
src/lib/            db schema, auth, attempt engine, scoring, analysis, plan engine, progress, points, Telegram, PDFs
src/components/     UI kit, exam runner & question renderers, charts, shells
src/app/            routes: (auth)/login, onboarding, student/*, exam/[id], teacher/*, admin/*, api/*
```
