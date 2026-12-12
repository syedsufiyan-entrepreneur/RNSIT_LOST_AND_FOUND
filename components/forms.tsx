"use client";
import { useFormState, useFormStatus } from "react-dom";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/form";
import type { ActionState } from "@/actions/auth";

function Submit({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return <Button type="submit" className="w-full" disabled={pending}>{pending ? "Please wait…" : children}</Button>;
}
export function AuthForm({ action, mode, next, token }: { action: (s: ActionState, fd: FormData) => Promise<ActionState>; mode: "login" | "register" | "forgot" | "reset" | "admin"; next?: string; token?: string }) {
  const [state, formAction] = useFormState(action, undefined);
  const pw = mode !== "forgot";
  return (
    <form action={formAction} className="space-y-4" noValidate>
      {next && <input type="hidden" name="next" value={next} />}
      {token && <input type="hidden" name="token" value={token} />}
      {mode === "register" && <div><Label htmlFor="full_name">Full name</Label><Input id="full_name" name="full_name" autoComplete="name" required /></div>}
      {mode !== "reset" && <div><Label htmlFor="email">College email</Label><Input id="email" name="email" type="email" autoComplete="email" placeholder="name@rnsit.ac.in" required /></div>}
      {pw && <div><Label htmlFor="password">{mode === "reset" ? "New password" : "Password"}</Label>
        <Input id="password" name="password" type="password" autoComplete={mode === "login" || mode === "admin" ? "current-password" : "new-password"} required />
        {(mode === "register" || mode === "reset") && <p className="mt-1 text-xs text-muted-foreground">10+ characters with upper-case, lower-case and a number.</p>}</div>}
      {(mode === "register" || mode === "reset") && <div><Label htmlFor="confirm">Confirm password</Label><Input id="confirm" name="confirm" type="password" autoComplete="new-password" required /></div>}
      {state?.error && <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-red-700 dark:text-red-300">{state.error}</p>}
      {state?.ok && <p role="status" className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3 text-sm text-emerald-800 dark:text-emerald-200">{state.ok}</p>}
      <Submit>{{ login: "Sign in", register: "Create account", forgot: "Send reset link", reset: "Update password", admin: "Sign in as administrator" }[mode]}</Submit>
      {mode === "login" && <p className="flex justify-between text-sm"><Link className="text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-foreground hover:decoration-accent" href="/forgot-password">Forgot password?</Link><Link className="text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-foreground hover:decoration-accent" href="/register">Create account</Link></p>}
      {mode === "register" && <p className="text-sm text-muted-foreground">Already registered? <Link className="text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-accent" href="/login">Sign in</Link></p>}
    </form>
  );
}
