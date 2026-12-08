# Final audit (branch `final-audit`)

## Phase 1: Teachers: blocked, needs your answer
This codebase (founderscdi, the Next.js app on Vercel) has **no public Teachers section**: no teacher
photos, no "IELTS 8.5 · 4+ года" badges, no on/off switch. Teachers here are only login accounts
(name + optional one-line bio) used in the sign-up dropdown and admin → Teachers. None of the 10 names
appear in the HTML of founderscdi.vercel.app, founderscdi.uz or foundersenglishschool.uz either.
The list probably belongs to another site (likely foundersenglishschool.uz or the old founderscdi.uz
admin). Nothing was changed.

## Phase 2: Audit
### Map
- Next.js 16 (App Router), Drizzle ORM: Postgres in production (`DATABASE_URL`), embedded PGlite locally.
- 63 pages, 25 API routes, 25 server-action files. Auth: signed JWT session cookie (jose, HS256).
- Services: Telegram Bot API (notifications), OpenAI / Anthropic (AI features), Vercel Blob (uploads),
  Datamuse + Wiktionary (vocabulary). **No Eskiz SMS in this codebase.**
- Env vars used: DATABASE_URL, AUTH_SECRET, CRON_SECRET, TELEGRAM_BOT_TOKEN/CHAT_ID/BOT_USERNAME,
  BLOB_READ_WRITE_TOKEN, OPENAI_API_KEY (+ model names), ANTHROPIC_API_KEY, WRITING_AI_ENDPOINT/KEY,
  SITE_URL, STAFF_*_PASSWORD, SEED_*, NEXT_PUBLIC_LOGIN_VIDEO_URL, DB_POOL_MAX, PGLITE_DIR.

### Security: what was checked and found
| Area | Result |
|---|---|
| Password hashing | bcrypt (cost 10) |
| Session cookie | HttpOnly, SameSite=Lax, Secure in production; idle + absolute expiry; secret required in production |
| Brute force | sign-in paused after 8 failures per account / 40 per network in 15 min; registration 10 per network per hour |
| API authorization | every route guarded; live test below |
| Server actions | all 25 files guarded (staff/admin helpers, teacher `guard()` with `canSeeStudent`) |
| IDOR | attempts/reports/registrations take the user from the session and check ownership; live test: student A gets 404/403 on student B's attempt |
| Input validation | zod on all JSON APIs; malformed bodies → 400 |
| SQL injection | Drizzle only, no raw SQL |
| XSS | no `dangerouslySetInnerHTML` with user data (only a fixed theme script) |
| Open redirect | none (no redirect built from input) |
| SSRF | admin PDF import only reads local uploads or https Vercel Blob |
| Uploads | type + extension allow-list, generated names; **fixed: 200 MB cap** (route is live on a self-hosted server) |
| Secrets in repo/history | scanned every commit: **none** (one false positive). `.env*` ignored. Only public env var is a video URL |
| Secrets outside the repo | `link to old foundersci/login.txt` on the Desktop holds an old-site login in plain text: delete it and change that password |
| Headers | CSP frame-ancestors/base-uri/object-src, HSTS (2y, includeSubDomains, preload), nosniff, X-Frame-Options, Referrer-Policy, Permissions-Policy, COOP, no x-powered-by. Full script CSP not added (would need nonces; risky) |
| Dependencies | 17 → 8 advisories: fixed cross-spawn (critical), lint deps, **Next.js 16.4.2 → 16.5.1**. Left: @vercel/blob's Vercel-CLI deps (only "fix" is a downgrade; removable after Contabo) and drizzle-kit (dev only) |
| Cron | /api/cron/daily fails closed in production without CRON_SECRET; /api/cron/reminders is open but idempotent with a 60 s cooldown |
| Seat booking | DB unique indexes; parallel-booking test passes (one 201/one 409) |

### API endpoint pass (local server, two test students)
| Endpoint | Anonymous | Wrong user | Malformed |
|---|---|---|---|
| POST /api/attempts | 401 | n/a | 400 |
| PATCH /api/attempts/[id] | 401 | 404 | 404 |
| POST /api/attempts/[id]/submit | 401 | 404 | 404 |
| GET /api/attempts/[id]/pdf | 401 | 403 | n/a |
| GET /api/reports/student/[id] | 401 | 403 | n/a |
| GET /api/reports/group | 401 | 401 (student) | n/a |
| GET/POST /api/mock-sessions | 401 | 409 (not yours) | 400 |
| POST /api/notifications/read, /api/typing, /api/vocab | 401 | n/a | 400 |
| GET /api/vocab/pdf, /api/pronounce, /api/library/[id]/pdf, /api/session | 401 | n/a | n/a |
| POST /api/telegram/webhook | 401 (secret header) | n/a | n/a |
| /api/admin/* (6 routes) | 401 (blob: 400, token never issued) | 401 as student | n/a |
| GET /api/health (new) | 200 | n/a | n/a |
No stack traces in any error response.

### Backend
- Added `/api/health` (200 when app + DB answer, 503 otherwise, no details).
- Errors: API routes catch and return generic messages; Telegram goes through an outbox with retries.
- Not done here: a full index/N+1 review and a backup plan. Production Postgres backups depend on the
  provider; on Contabo this becomes a daily `pg_dump` + restore test (Phase 4).

### UI/UX (390, 768, 1400 wide, 18 pages)
- No horizontal overflow on any page at any width.
- Fixed: tap targets under 44 px (header buttons, calendar arrows, Cambridge chips, small buttons, tabs,
  landing nav) now have a 44×44 hit area without changing how they look.
- Fixed: link inside a link on the dashboard (invalid HTML, hydration warning).
- Earlier this week: night-mode contrast audit of every student page, all clean.
- Not run: Lighthouse. Biggest client chunk is 568 KB (the 3D seat picker's three.js, loaded only on
  the registration page).

### Final checks
`next build` ✓ · type-check ✓ · lint 0 errors (2 warnings in admin files) · tests 25/25 ✓
