# Running this for ~1,000 members (Vercel + Neon)

## One-time setup after pulling these changes
1. `DATABASE_URL`: use the **pooled** Neon host and append `&pgbouncer=true&connection_limit=1`. `DIRECT_URL` stays the direct (non-pooler) host.
2. `npx prisma migrate deploy` (applies the versioned migrations; safe on existing data).
3. Vercel -> Settings -> Environment Variables: add `CRON_SECRET` (long random string). Optional: `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`.
4. Vercel -> Storage -> create a **private Blob** store and connect it to the project (adds `BLOB_STORE_ID` + OIDC credentials; optional `BLOB_READ_WRITE_TOKEN` for local use).
5. Neon project region should match `vercel.json` -> `regions` (`sin1` = Singapore). Change both together if you pick another region.
6. Use a transactional email provider (Resend, Brevo, Amazon SES) for `SMTP_*`; check its daily send limit before launch day.

## What changed
| Area | Change |
|---|---|
| Photos | Resized in the browser to <=1280 px JPEG (~150-300 KB), stored in a **private Vercel Blob** store, served through a session-checked route. Server ceiling 2 MB. |
| Matching | Candidates filtered in SQL (same category or "other", +-60 days, newest 300) instead of an arbitrary 500. |
| Indexes | Matching/search, retention, notifications unread, connection requests, tokens, images. |
| Rate limiting | `@upstash/ratelimit` sliding windows shared by every instance when configured; per-instance memory fallback; sign-up and reset limits raised for campus Wi-Fi (many students share one IP). |
| Polling | Unread badge 60 s; open chat 4 s while active, backs off to 15 s when quiet. |
| Landing page | Cached 5 minutes instead of 6 queries per visit. |
| Cleanup | Daily cron (`/api/cron/cleanup`, 02:30 IST): expired tokens, read notifications > 90 d, orphan photos (Blob file + DB row), photos of finished reports > 180 d, auto-close unmatched reports > 90 d. Deletions are batched and bounded per run. |

## When to do more
| Signal | Action |
|---|---|
| `ImageFile` table > 300-400 MB | Check that the Blob store is connected; only local/dev rows fall back to Postgres |
| Neon compute near 100 CU-hours/month | Upgrade to Neon Launch (pay-as-you-go) |
| Vercel invocations near 1M/month, or the college runs it officially | Vercel Pro (Hobby is non-commercial only) |
| 50k+ reports | `pg_trgm` GIN index for search |
| 50+ simultaneous chats | Realtime service (Pusher/Ably/Supabase Realtime) instead of polling |

Known gap: reports stuck in `match_found` are not auto-closed (only `searching` ones are), because the status rules do not allow a direct jump.
