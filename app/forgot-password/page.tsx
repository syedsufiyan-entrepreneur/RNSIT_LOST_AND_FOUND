import { AuthShell } from "@/components/auth-shell";
import { AuthForm } from "@/components/forms";
import { forgotPassword } from "@/actions/auth";
export default function Forgot() { return <AuthShell title="Reset your password" subtitle="We will email a reset link to your college address."><AuthForm action={forgotPassword} mode="forgot" /></AuthShell>; }
