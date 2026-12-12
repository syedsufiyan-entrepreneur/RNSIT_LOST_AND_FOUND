import { AuthShell } from "@/components/auth-shell";
import { AuthForm } from "@/components/forms";
import { signUp } from "@/actions/auth";
export default function Register() {
  return <AuthShell title="Create your account" subtitle="Only @rnsit.ac.in emails can register. You must verify your inbox before signing in."><AuthForm action={signUp} mode="register" /></AuthShell>;
}
