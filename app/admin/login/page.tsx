import { AuthShell } from "@/components/auth-shell";
import { AuthForm } from "@/components/forms";
import { adminSignIn } from "@/actions/auth";
export default async function AdminLogin({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  return (
    <AuthShell title="Administrator login" subtitle="Restricted. Administrator access is granted only by the system owner.">
      {sp.error === "forbidden" && <p role="alert" className="mb-4 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-red-700 dark:text-red-300">You do not have administrator access.</p>}
      <AuthForm action={adminSignIn} mode="admin" />
    </AuthShell>
  );
}
