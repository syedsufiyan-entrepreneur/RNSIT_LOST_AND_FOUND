# Deploying to Vercel

This app runs on Vercel's serverless platform with Neon Postgres and Prisma. This page is the
checklist for a production deployment. It does not contain real secrets.

## 1. Prisma / build

`package.json` already runs Prisma generation in both places Vercel needs it:

```json
"build": "prisma generate && next build",
"postinstall": "prisma generate"
```

Do **not** run `prisma db push` as part of the build. Apply schema changes separately (see step 4).

Vercel project settings:

| Setting | Value |
| --- | --- |
| Framework preset | Next.js |
| Node.js version | 20.x (Prisma 5.20 + Next.js 15.5 are tested there) |
| Install command | `npm install` (default) |
| Build command | `npm run build` (default) |
| Output directory | `.next` (default) |
| Region | `sin1` (matches `vercel.json` and the Singapore Neon project) |

## 2. Environment variables

Add these in **Project → Settings → Environment Variables**. Use the same values for
Production (and Preview if you use it). Server secrets must never be prefixed with
`NEXT_PUBLIC_`.

### Required

| Variable | Notes |
| --- | --- |
| `DATABASE_URL` | Neon **pooled** host. Append `&pgbouncer=true&connection_limit=1`. Used at runtime and at build time (the home page is statically generated with `revalidate = 300`). |
| `DIRECT_URL` | Neon direct (non-pooler) host. Not needed by the running app, but keep it set for CLI tasks. |
| `AUTH_SECRET` | 32+ random characters. Changing it signs every user out. |
| `NEXT_PUBLIC_SITE_URL` | Public production URL, e.g. `https://your-app.vercel.app`. Inlined at build time and used in verification/reset links. |
| `CRON_SECRET` | Long random string. Vercel automatically sends `Authorization: Bearer <CRON_SECRET>` to the cron route. Without it the route returns 401. |
| `SMTP_HOST` | Required in production. Without it registration is refused and password reset returns an error instead of writing links to the logs. |
| `SMTP_PORT` | `587` (STARTTLS) or `465` (implicit TLS). |
| `SMTP_USER` | Provider username. |
| `SMTP_PASS` | Provider password or app password. |
| `EMAIL_FROM` | Verified sender, e.g. `RNSIT Lost & Found <no-reply@yourdomain>`. `MAIL_FROM` is still accepted as a fallback. |

### Required for shared rate limiting

| Variable | Notes |
| --- | --- |
| `UPSTASH_REDIS_REST_URL` | Upstash Redis REST endpoint. Required in production so limits are shared by every instance. |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash REST token. |

Create a free Redis database at upstash.com and copy its REST URL and token. Without these the
app falls back to an in-memory limiter per instance (fine locally, easy to bypass in production).
The limiter uses `@upstash/ratelimit` sliding windows; if Redis is unreachable it fails open to
the in-memory limiter instead of locking users out.

### Recommended

| Variable | Default | Notes |
| --- | --- | --- |
| `ADMIN_REQUIRE_MFA` | `true` | Keep enabled in production. |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | `support@example.com` | Shown on public pages; build-time inlined. |
| `MATCH_THRESHOLD` | `40` | Minimum score for a suggested match. |
| `AUTO_CLOSE_DAYS` | `90` | Cron: close unmatched reports after this many days. |
| `IMAGE_KEEP_DAYS` | `180` | Cron: detach photos of finished reports after this many days. |
| `NOTIFICATION_KEEP_DAYS` | `90` | Cron: delete read notifications after this many days. |

### Object storage (required in production)

Create a **private** Blob store (Project → Storage → Create → Blob → Private) and connect it to
the project. Vercel injects `BLOB_STORE_ID` and rotating OIDC credentials automatically. To use
the store locally, run `vercel env pull` to get `BLOB_READ_WRITE_TOKEN`, or run `vercel blob
create-store <name> --access private --yes`.

| Variable | Notes |
| --- | --- |
| `BLOB_STORE_ID` | Added by Vercel when the store is connected. Used with `VERCEL_OIDC_TOKEN`. |
| `VERCEL_OIDC_TOKEN` | Issued and rotated by Vercel; never set or read it manually. |
| `BLOB_READ_WRITE_TOKEN` | Optional long-lived token, mainly for local development. |

Without Blob credentials the app falls back to inline Postgres storage, which is fine locally but
not recommended for production. Blob URLs stay private: the browser only ever sees
`/api/images/[id]`, which checks the session before streaming the file.

### Optional features

| Variables | Effect |
| --- | --- |
| `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL` | Photo auto-fill on the report form. Leave unset to hide it. |
| `NEON_AI_GATEWAY_BASE_URL`, `NEON_AI_GATEWAY_TOKEN` | Use Neon AI Gateway instead of a provider key. |
| `ASSISTANT_AI_BASE_URL`, `ASSISTANT_AI_API_KEY`, `ASSISTANT_AI_MODEL` | Separate endpoint for the FindIt Assistant. |

## 3. Cron job

`vercel.json` already registers the daily cleanup:

```json
{ "crons": [{ "path": "/api/cron/cleanup", "schedule": "0 21 * * *" }] }
```

`0 21 * * *` is UTC, i.e. **02:30 IST**. The route:

- requires `Authorization: Bearer $CRON_SECRET` (constant-time comparison),
- fails closed with 401 when `CRON_SECRET` is unset,
- has `maxDuration = 60` (Hobby limit). Cleanup is currently unbounded; if the tables grow a lot,
  batch the deletes before this becomes a problem.

Vercel Hobby allows one cron run per day and may start it later within the scheduled hour.

## 4. Database schema

Schema changes are versioned in `prisma/migrations/`. From a trusted machine, with the
production `DATABASE_URL` / `DIRECT_URL` available, apply them with **`migrate deploy`**
(never `migrate dev`, never `db push` against production):

```powershell
npx prisma migrate deploy
npx prisma migrate status
```

`migrate deploy` only applies migration files that are not recorded yet; it never resets data.
The initial migration was baselined on the existing Neon database, so it is already marked as
applied there.

## 5. First administrator

Admin accounts cannot be created through the public site. Set `ADMIN_EMAIL`, `ADMIN_PASSWORD`
and (optionally) `ADMIN_NAME` in the environment, then run this locally against the production
database:

```powershell
npm run db:ensure-admin
```

The script reads the credentials from the environment (nothing is hardcoded), creates or updates
only that account, and never deletes data. Then sign in at `/admin/login`. The first login asks
you to scan a TOTP QR code. Change the password after the first login.

## 6. Post-deploy smoke test

1. **Public site** loads, and the stats strip shows numbers instead of the "Database not reachable" warning.
2. **Health** returns JSON with `"status": "ok"`, `"ready": true` and database latency:
   `curl.exe -s https://your-app.vercel.app/api/health`. A `503` means the database is unreachable;
   `"degraded"` means a required setting (SMTP, Blob, Upstash, cron secret, site URL) is missing.
3. **Register** a new `@rnsit.ac.in` address; the verification email arrives and its link signs you in.
4. **Password reset** sends an email and the link works once.
5. **Report + upload** a photo (up to 2 MB after browser compression); the image appears on the report and opens through `/api/images/[id]`. View source or the network tab: the private Blob URL must never appear.
6. **Matching**: create a lost and a matching found report from two different accounts; both get a possible match.
7. **Chat**: "This is mine" opens the conversation immediately; both parties can message.
8. **Handover**: reach `ready_for_handover`, owner shows the 6-digit code, finder enters it, both reports become `Recovered`.
9. **Admin**: `/admin/login` requires MFA, the overview loads, and an admin action appears in the audit log. Open **System** and confirm every required row is green. See [`docs/ADMIN.md`](ADMIN.md) for the console runbook.
10. **Cron** (manual, against a test database):

   ```powershell
   # 401 without the header
   curl.exe -i https://your-app.vercel.app/api/cron/cleanup
   # 401 with a wrong header
   curl.exe -i -H "Authorization: Bearer wrong" https://your-app.vercel.app/api/cron/cleanup
   # 200 with the real secret
   curl.exe -i -H "Authorization: Bearer $env:CRON_SECRET" https://your-app.vercel.app/api/cron/cleanup
   ```

   Run the last command only when you are comfortable with the cleanup running; it deletes
   expired tokens, old read notifications, and unreferenced images.

## 7. Serverless notes

- Sessions and admin MFA are stateless (signed cookie + TOTP); no server memory is required.
- Photos live in a private Blob store in production; the database keeps only metadata and a Blob
  URL. The daily cron deletes the Blob object before its `ImageFile` row. Locally, photos fall
  back to inline Postgres storage when no Blob credentials are present.
- Rate limits use `@upstash/ratelimit` sliding windows shared by every instance when the Upstash
  variables are set. Without them, limits fall back to per-instance memory; keep an eye on the
  `[rate-limit]` warning in the function logs.
- Account emails are HTML with a plain-text alternative. Without SMTP they are printed only in
  development; in production a missing `SMTP_HOST` makes registration and password reset fail
  with a clear message instead of logging the link.
- `scripts/ensure-admin.ts` cannot run on Vercel; use it locally against the production database.
- `.env`, `.env.local`, `.vercel`, and `.neon` are git-ignored. Never commit them.

## 8. Go-live checklist

- [ ] Production `AUTH_SECRET` and `CRON_SECRET` are new random values (not copied from local).
- [ ] `DATABASE_URL` is the pooled Neon host with `pgbouncer=true&connection_limit=1`.
- [ ] `NEXT_PUBLIC_SITE_URL` is the final HTTPS URL and was set **before** the build.
- [ ] SMTP sends a real verification email; `EMAIL_FROM` is a verified sender.
- [ ] A private Blob store is connected; a test upload shows a Blob URL only in server code.
- [ ] Upstash REST URL/token are set, and repeated failed logins are blocked across instances.
- [ ] `npx prisma migrate deploy` has been applied to the production database.
- [ ] An administrator exists, `/admin/login` requires MFA, and `/admin/system` is all green.
- [ ] `/api/health` returns `"status": "ok"` and `"ready": true`.
- [ ] The manual cron request returns 401 without `CRON_SECRET` and 200 with it (test database).
- [ ] Landing page Lighthouse performance > 90, accessibility 100.
- [ ] Neon backup/branch and an owner for the admin mailbox are documented.

See [`docs/ADMIN.md`](ADMIN.md) for the day-to-day administrator runbook and incident steps.
