import { requireAdmin } from "@/lib/auth";
import { AuthShell } from "@/components/auth-shell";
import { MfaSetup } from "@/components/mfa-setup";
export default async function Mfa() {
  await requireAdmin({ skipMfa: true });
  return <AuthShell title="Two-factor authentication" subtitle="Administrator access requires a code from your authenticator app."><MfaSetup /></AuthShell>;
}
