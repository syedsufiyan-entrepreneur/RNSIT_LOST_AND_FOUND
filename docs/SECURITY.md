# Security notes
* Passwords: bcrypt (cost 12). Sessions: signed HTTP-only, SameSite=Lax cookie (7 days; Secure in production). Suspension takes effect on the next request because the user is reloaded from the database each time.
* E-mail verification and reset tokens are random, stored only as SHA-256 hashes, single-use and time-limited.
* Admin: created only with `npm run db:ensure-admin` on a trusted machine; TOTP MFA required by default; every admin action writes `AuditLog`; admins cannot read private chats.
* Public pages expose only statistics and item name/category/colour/date. Private notes (`ReportPrivate`) are shown only to the reporter and administrators.
* Input is validated with Zod; Prisma parameterises all queries; React escapes output; security headers in `next.config.mjs`.
* Rate limits: sign-up, login, admin login, password reset, report creation, uploads, messages, MFA codes (in-memory).
* Add a Content-Security-Policy and a CAPTCHA on registration if you see abuse.
