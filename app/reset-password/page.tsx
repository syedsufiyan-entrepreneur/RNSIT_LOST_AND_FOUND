import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { AuthForm } from "@/components/forms";
import { resetPassword } from "@/actions/auth";
export default async function Reset({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const sp = await searchParams;
  if (!sp.token) return (
    <AuthShell title="Reset link missing" subtitle="Open the link from your email, or request a new one on the Forgot password page.">
      <p className="text-sm"><Link href="/forgot-password" className="text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-accent">Request a new reset link</Link></p>
    </AuthShell>
  );
  return <AuthShell title="Choose a new password"><AuthForm action={resetPassword} mode="reset" token={sp.token} /></AuthShell>;
}
