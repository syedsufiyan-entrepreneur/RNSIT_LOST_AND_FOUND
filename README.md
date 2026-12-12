# RNSIT Lost & Found (Neon + Prisma edition)

Report lost items, report found items, search, get automatic match suggestions, connect privately and track every report to recovery. Only verified `@rnsit.ac.in` accounts can use it.

**Stack (pinned in package.json):** Next.js 15.5.29 · React 18.3.1 · TypeScript 5.6.2 · Tailwind CSS 3.4.13 · Framer Motion 11.11.1 · Lenis 1.1 · React Hook Form 7.93.0 + Zod 4.6.7 · Recharts 2.12.7 · Lucide React 0.451.0 ·
**PostgreSQL on Neon** via Prisma 5.20.0 · own authentication (bcryptjs 2.4.3, jose 5.9.3 signed cookies, otplib 12.0.1 for admin MFA) · nodemailer 10.6.6 · Vitest 4.1.12.
UI components in `components/ui` follow shadcn/ui conventions (hand-written).

> **Verification status.** On Node 20.20.2 this build passes `npm run typecheck`, `npm test` (90 tests)
> and `npm run build`. The landing page scores 0.94 mobile / 1.0 desktop in Lighthouse, with
> accessibility, best practices and SEO at 100. Run Step 8 after any change.

## Step 1 — Tools
Node.js 20.20+ (https://nodejs.org), Git, VS Code. In PowerShell, if `npm` is blocked: `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned`.

## Step 2 — Extract and open
Extract the ZIP, then in VS Code use **File → Open Folder** on the folder that directly contains `package.json`. Open **Terminal → New Terminal**.

## Step 3 — Install
```powershell
npm install
```
(This also runs `prisma generate`. Commit the `package-lock.json` it creates; later use `npm ci`.)

## Step 4 — Create the Neon database
1. Sign up at https://neon.tech → **Create project** (pick the region closest to you, e.g. Singapore).
2. On the project dashboard click **Connect**. Copy the connection string with **Connection pooling ON** → this is `DATABASE_URL`. Turn pooling OFF and copy again → `DIRECT_URL`. (If you only get one, use it for both.)
3. Create the settings file:
   ```powershell
   copy .env.example .env
   ```
4. Open `.env` and fill in `DATABASE_URL`, `DIRECT_URL` and `AUTH_SECRET` (generate it with
   `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`). Keep the quotes.
5. Create the tables (applies the versioned migrations, no data reset):
   ```powershell
   npx prisma migrate deploy
   ```
   You should see "All migrations have been successfully applied". (`npm run db:studio` opens a browser table viewer.)

## Step 5 — Email (verification and password reset)
Email-ownership verification needs a mail account. For **local testing leave `SMTP_*` blank**: the verification/reset link is then printed in the terminal where `npm run dev` runs — copy it into the browser.
For real use, fill `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` (e.g. Gmail with an App Password, Brevo, or Resend SMTP). In production the app **refuses to register accounts** if SMTP is not configured, so nobody can sign up without proving they own the mailbox. Verification and reset emails are sent as HTML with a plain-text fallback; without SMTP they are printed in the development terminal only.

How the `@rnsit.ac.in` rule is enforced: Zod validation in the browser and in the server action; a second check inside the account-creation code; the login cookie is only issued after the emailed link was opened; every protected page re-checks the verified flag and domain.

## Step 5b — Optional AI photo auto-fill
On the report form, **Analyze photo** sends the selected picture once to a vision model and fills in the item name, category, colour, brand, description and visible features. The user can edit everything and is warned not to publish ID numbers, names, faces or QR codes.

Enable it by setting `AI_API_KEY` (and optionally `AI_BASE_URL` / `AI_MODEL`) in `.env`. Any OpenAI-compatible Chat Completions endpoint works, including Google Gemini:
```powershell
AI_API_KEY="your-key"
AI_BASE_URL="https://generativelanguage.googleapis.com/v1beta/openai"
AI_MODEL="gemini-3.5-flash-lite"
```
On Neon you can instead use the **AI Gateway**: set `aiGateway: true` in `neon.ts`, run `neon deploy` / `neon env pull`, and the app automatically picks up `NEON_AI_GATEWAY_BASE_URL` + `NEON_AI_GATEWAY_TOKEN` (AI Gateway credits are required). No separate provider key is needed.
Leave `AI_API_KEY` blank to hide the feature completely. The route (`/api/ai/analyze`) requires a signed-in user, rate-limits each user to 20 analyses per hour, verifies the file signature, and never stores the analysed photo or the extracted ID-card text. Photos are still uploaded through the normal `/api/upload` route only when the report is submitted.


## Step 5c — FindIt Assistant (guided chat)
**FindIt Assistant** (in the sidebar, or `/assistant`) files a lost/found report as a short conversation. It asks one question at a time: what happened (lost or found), item, category, colour, optional brand, distinguishing details, campus location, date/time, where a found item is now, and how you prefer to be contacted. It then shows a summary and asks **“Shall I submit this report?”** — the report is only created after you confirm.

* The flow, validation and privacy rules are deterministic (`lib/assistant.ts`), so the assistant works with **no API key**.
* Answers like “yesterday evening”, “today at 5 pm” or “2 days ago” are parsed in India time (`Asia/Kolkata`).
* Vague locations (“somewhere in college”) get one follow-up question, then default to “Other”.
* For an ID card it asks only for the **name or roll number** printed on it, never Aadhaar/bank/card numbers, and stores that in the private verification notes — not the public description.
* Long numbers are redacted from free-text answers. The assistant never shows details of found items and never promises recovery.
* Reports are created through the normal `createReport` server action, so login, verification, rate limits and Zod validation all still apply.

With an AI key configured (the same `AI_API_KEY` used by photo auto-fill, or `ASSISTANT_AI_*` / Neon AI Gateway), the assistant also understands free-form answers and replies in Hindi or Kannada; the guided engine still validates every field. Attaching a photo reuses the optional vision auto-fill from Step 5b (requires `AI_API_KEY`), pre-filling fields it can see and leaving identity details to the student.

`contact_preference` is stored privately with the report (owner and administrators only). If your database predates this feature, run `npx prisma migrate deploy` once to apply the change.

## Step 6 — Create the administrator (only way)
Public registration can never create an admin. Set `ADMIN_EMAIL`, `ADMIN_PASSWORD` and (optionally) `ADMIN_NAME` in `.env`, then run on your own computer:
```powershell
npm run db:ensure-admin
```
(password: 10+ characters with upper-case, lower-case and a number). Then sign in at `/admin/login`; the first time you are asked to scan a QR code with an authenticator app (MFA is on by default; `ADMIN_REQUIRE_MFA=false` disables it for local experiments only). Change the password after the first production login.

## Step 7 — Run
```powershell
npm run dev
```
Open http://localhost:3000. Register a normal user and open the verification link from the terminal (or inbox): it activates the account and **signs you in automatically** and opens the dashboard. Later visits use `/login`.

### UI, motion and accessibility
The public landing page, auth screens and policy pages use scroll reveals, a staggered hero and Lenis smooth scrolling. The signed-in app adds route fades, staggered card lists, hover lift, an animated match-score ring, skeletons and smooth toasts. Cleaner-empty states include an inline illustration. Reduced-motion users get static content everywhere, and the FAQ/OTP controls are keyboard accessible. See [`docs/UI.md`](docs/UI.md) for the full list and a manual check.

## Step 8 — Quality checks
```powershell
npm run lint
npm run typecheck
npm run test
npm run build
```
Tests cover: college-email rules, report validation, status transitions, matching score, password/token hashing, session tokens and the FindIt Assistant flow (lost/found, dates, ID-card privacy, vague locations, photo merging).

## Step 9 — Manual test script
Use two ordinary accounts (A, B) and the admin, with fake data.
1. Register `someone@gmail.com` → rejected. Register A and B, verify, sign in.
2. A: lost report "Black leather wallet" (Wallets, black, Library). ID looks like `RNS-L-2026-0001`.
3. B: found report "Leather wallet black", similar date/location. Both get a "Possible match" notification; **Matches** shows the score; both reports are "Potential match found".
4. A: *Request connection* → B: *Accept* → chat works for both (refreshes every ~6 s while visible).
5. Either: *Start ownership verification* → *Mark ready for handover*. At the handover, A (lost owner) taps *Show handover code*; B (finder) enters the 6-digit code. A wrong code is rejected; the correct one marks both reports "Recovered".
6. Privacy: B cannot see A's private notes; a third user opening A↔B's `/messages/<id>` gets 404.
7. Admin: overview numbers/charts, user suspend (needs a reason; the suspended user is signed out on their next request), flag/remove/reject reports, audit log.
8. Assistant: open **FindIt Assistant**, answer “Lost” → “black wallet” → Wallet → black → skip → “scratch on the front” → Library → “yesterday evening” → In-app chat. Check the summary, answer “No, change the location”, then “Block B”, confirm, and open the created report. Submit a found report too and check the private “Item location” and “Preferred contact” notes are visible only to its owner/admin.

## Step 10 — Deploy (Vercel + Neon)
1. Push to GitHub (`git init`, commit, create repo, `git push`). `.env` is git-ignored.
2. https://vercel.com/new → import the repo → add every variable from `.env.example` (`NEXT_PUBLIC_SITE_URL` = your Vercel URL, real SMTP values, a **new** `AUTH_SECRET`). Deploy.
3. Run `npx prisma migrate deploy` once locally with the production `DATABASE_URL`/`DIRECT_URL` (or use the same Neon database). Create the admin with `npm run db:ensure-admin` against that database.
4. Test registration + verification email, password reset and admin login on the live URL.
5. Check `/api/health` returns `"status": "ok"` and `"ready": true`, then open **Admin → System** and confirm every required row is green.
6. Work through the go-live checklist in [`docs/VERCEL.md`](docs/VERCEL.md); the admin runbook is [`docs/ADMIN.md`](docs/ADMIN.md).

## Step 11 — Maintain
Neon backups/branching (Neon console → Branches; use a branch for risky changes), `npm outdated` / `npm audit` monthly, review admins and the audit log, add error monitoring (Sentry), decide a retention period and update `/privacy`. Tune matching with `MATCH_THRESHOLD` and the weights in `lib/matching.ts`.
For schema changes in production move from `db push` to `prisma migrate` (https://www.prisma.io/docs/orm/prisma-migrate).

---
## How it is built
* **Business rules** are in `lib/services/workflow.ts` and `admin.ts`: report numbers (atomic counter → `RNS-L-2026-0001`), validated status transitions with history rows, matching, connection/handover workflow, blocking, messaging, admin actions with audit logs.
* **Authorization** is code-based (there is no database row-level security): every page calls `requireUser()`/`requireAdmin()`; every query is scoped by the signed-in user's id; services re-check ownership/participation; `/api/*` routes check the session themselves.
* **Images** are stored in a **private Vercel Blob store** in production (inline in Postgres when Blob is not configured locally). Max 2 MB, file signature checked, and only logged-in users can fetch them through `/api/images/[id]`; the storage URL is never exposed to the browser.
* **AI photo auto-fill** (optional) calls an OpenAI-compatible vision model from `/api/ai/analyze`, requires sign-in, rate-limits per user and returns only redacted suggestions; the photo is not stored by that step.
* **FindIt Assistant** is a deterministic conversation engine (`lib/assistant.ts`) over the normal report submission path; an optional AI layer (`lib/assistant-ai.ts`) only normalises answers and translates prompts. Conversation state lives in the browser and is sanitised on every request; photos must belong to the signed-in user before they are attached.
* **UI/motion** is decorative: Framer Motion handles entrances and micro-interactions, Lenis smooths public pages only, and `prefers-reduced-motion` disables both. See `docs/UI.md`.
* **Real-time** is polling (unread badge 20 s, open chat 4 s).
* Match score = name 30 + category 20 + colour/brand 15 + description 15 + date 10 + location 10 (ranking aid, not proof of ownership).

## Known limitations / manual steps
* No database-level security policies: protection depends on the application code. Never give other apps direct access to this database.
* Rate limits are shared across serverless instances only when `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` are set; otherwise they are per instance.
* Email notifications other than verification/reset are not sent (in-app only).
* Images are capped at 2 MB; without Blob credentials in production, uploads fall back to inline Postgres and can grow the database.
* Admin "reject/cancel" of a report does not automatically reset the other party's report if a connection was already accepted.
* One active connection request per report; declining returns both reports to "Potential match found".
* The location list (`lib/constants.ts`) and the privacy page are generic templates — edit for RNSIT.
