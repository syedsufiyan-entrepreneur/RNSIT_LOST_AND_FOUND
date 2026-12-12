# Administrator guide

The admin console is separate from the student/faculty app: it lives under `/admin`, has its own
sign-in page, and requires a verified `@rnsit.ac.in` account with `role = admin`. It is never
reachable through public registration.

## 1. Signing in

1. Open `/admin/login` and sign in with the administrator email and password.
2. On first sign-in the app shows a TOTP QR code at `/admin/mfa`. Scan it with Google
   Authenticator, Authy, 1Password, etc., then enter the 6-digit code.
3. MFA is required by default (`ADMIN_REQUIRE_MFA=true`). Do not disable it on the live site.
4. Sessions last 7 days. Use **Sign out** in the console header when you finish, especially on a
   shared computer.

Create the first administrator from a trusted machine (never through the public site). Set
`ADMIN_EMAIL`, `ADMIN_PASSWORD` and `ADMIN_NAME` in the environment, then run:

```powershell
npm run db:ensure-admin
```

The script reads the credentials from the environment (nothing is hardcoded) and never deletes
data. The password needs 10+ characters with upper-case, lower-case and a number. To create another
administrator later, change `ADMIN_EMAIL` and run the same command. There is no self-service admin
sign-up and no admin promotion button in the console.

## 2. What each page does

| Page | Use it for |
| --- | --- |
| **Overview** | Totals, recovery rate, average days to recovery, 30-day lost/found chart, category and status breakdown, open moderation count. |
| **Users** | Search by name, email or user ID. Suspend or reactivate an ordinary account. Administrators cannot be suspended here. |
| **Reports** | Review every listing, change moderation state (approve / pending / flag / remove), and cancel, reject or close a report with a reason. |
| **Matches & connections** | Oversight of match score, request state and handover confirmations. Private chat messages are **not** visible. |
| **Moderation reports** | Reports raised by users against a listing or a conversation. Resolve or dismiss each one with a reason. |
| **Audit log** | Every administrative action: who did it, when, on which entity, and why. |
| **System** | Deployment health: database latency, runtime/region, and whether SMTP, Blob storage, shared rate limiting, cron secret and MFA are configured. |

Every action that changes data requires a reason of at least 5 characters and is written to the
audit log. Treat that log as the record of why something was removed or an account was suspended.

## 3. Safety rules

- **Never ask for a password, one-time code or full ID number.** Ownership is verified in chat and
  at handover; administrators do not arbitrate ownership by reading private notes.
- **Private messages stay private.** The console shows moderation report text and connection state,
  not chat contents. Do not request screenshots of private conversations unless a safety incident
  requires it and the people involved agree.
- **Do not suspend an account as a first step.** Prefer flagging/removing a listing or resolving a
  moderation report. Suspension signs the person out on their next request and blocks sign-in.
- **Do not disable MFA** to make testing easier on the production deployment.
- **Use a reason that a future administrator can understand** ("Spam listing: duplicate of
  RNS-F-2026-0014"), not "test" or "bad".

## 4. Routine checks

Weekly:

1. Open **Overview** and compare new reports with recovered items.
2. Open **Moderation reports** and clear anything open.
3. Skim **Audit log** for actions you do not recognise.
4. Open **System** and confirm every required row is green.

Monthly:

1. Review the administrator list (`/admin/users`, filter by the admin badge) and remove access for
   people who no longer need it by demoting them in the database or creating a replacement admin.
2. Check Neon backups/branches and run `npm outdated` / `npm audit` on a development machine.
3. Confirm the daily cron has been running (`/api/cron/cleanup` responses appear in Vercel logs).

## 5. Common incidents

| Situation | Action |
| --- | --- |
| A listing contains personal data or abuse | **Reports** → set moderation to `removed` with a reason; resolve the related moderation report. |
| Someone is harassing another user | **Users** → suspend with a reason; keep the audit entry; preserve the report text. Do not read private chat. |
| A user lost access to their email | They cannot reset the password themselves. Ask them to contact you from a campus channel you trust; verify identity in person before any manual reset. |
| An administrator lost their authenticator | Reset `mfa_enabled`/`mfa_secret` for that account directly in the database, then have them re-enrol at `/admin/mfa`. Use a Neon branch/backup if unsure. |
| Suspected secret leak | Rotate `AUTH_SECRET` (signs everyone out), `CRON_SECRET`, SMTP password and Upstash token in Vercel, then redeploy. Review **Audit log**. |
| Database unreachable | `/api/health` returns 503. Check the Neon project status and `DATABASE_URL`; the public landing page still renders its cached shell. |

## 6. Health endpoint

`GET /api/health` is public and read-only. It returns `200` when the database answers and `503`
when it does not, together with non-secret configuration checks (SMTP, Blob, Upstash, cron secret).
Point an uptime monitor at it. It never returns connection strings, tokens or passwords.

The same information is rendered for administrators at `/admin/system`.
