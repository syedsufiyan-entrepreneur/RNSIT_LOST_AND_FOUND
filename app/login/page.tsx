import { AuthShell } from "@/components/auth-shell";
import { AuthForm } from "@/components/forms";
import { signIn } from "@/actions/auth";

const ERROR: Record<string, string> = {
  verify: "Please verify your @rnsit.ac.in email before signing in.",
  suspended: "This account is suspended.",
  auth: "That link is invalid or expired. Please try again.",
};
const NOTICE: Record<string, string> = {
  post: "Please log in to post an item. Your report form will open after you sign in.",
  login: "Please log in to continue.",
  expired: "Your session expired. Please log in again.",
};

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string; next?: string; notice?: string; verified?: string; reset?: string }> }) {
  const sp = await searchParams;
  return (
    <AuthShell title="Student / Faculty login" subtitle="Sign in with your verified @rnsit.ac.in account.">
      {sp.verified && <p role="status" className="mb-4 rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3 text-sm text-emerald-800 dark:text-emerald-200">Email verified. You can sign in now.</p>}
      {sp.reset && <p role="status" className="mb-4 rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3 text-sm text-emerald-800 dark:text-emerald-200">Password updated. Please sign in.</p>}
      {sp.notice && NOTICE[sp.notice] && <p role="status" className="mb-4 rounded-xl border border-accent/25 bg-accent/10 p-3 text-sm text-accent">{NOTICE[sp.notice]}</p>}
      {sp.error && ERROR[sp.error] && <p role="alert" className="mb-4 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-200">{ERROR[sp.error]}</p>}
      <AuthForm action={signIn} mode="login" next={sp.next} />
    </AuthShell>
  );
}
