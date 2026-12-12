# Troubleshooting
| Symptom | Fix |
|---|---|
| `Environment variable not found: DATABASE_URL` | The file must be named `.env` (not `.env.example`/`.env.txt`) and sit next to `package.json`. Check with `dir -Force .env*`. |
| `AUTH_SECRET is missing or too short` | Set `AUTH_SECRET` in `.env` (32+ characters), restart `npm run dev`. |
| `P1001 Can't reach database server` | Wrong connection string, or the Neon project is waking up; retry. Keep `?sslmode=require`. |
| `prisma db push` hangs with a pooled URL | Use the **direct** (non-pooled) string for `DIRECT_URL`. |
| Registration works but no email | Without SMTP the link is printed in the `npm run dev` terminal (development only). In production, set `SMTP_HOST`/`EMAIL_FROM`; signup and password reset show a configuration error rather than logging the link. |
| "Verify your email first" | Open the emailed/terminal link; links expire after 24 h — register again to get a new one. |
| Admin login says incorrect | Check `ADMIN_EMAIL`/`ADMIN_PASSWORD` and run `npm run db:ensure-admin`; the email must end with `@rnsit.ac.in`. |
| `npm` blocked in PowerShell | `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned`. |
| Type errors from `npm run typecheck` | Send me the full output; they are usually one-line fixes. |
| No matches generated | Lower `MATCH_THRESHOLD`; matches only compare opposite-type reports from different users. |
