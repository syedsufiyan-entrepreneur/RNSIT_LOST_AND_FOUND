import { requireUser } from "@/lib/auth";
import { ProfileForm } from "@/components/profile-form";
export default async function Profile() {
  const u = await requireUser();
  return (
    <div className="space-y-4"><div><p className="eyebrow text-accent">Account</p><h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">Your <span className="text-gradient">profile</span></h1>
      <p className="mt-1 text-sm text-muted-foreground">{u.email} (verified) · User ID {u.user_code}. Your email and phone are never shown to other users.</p></div>
      <ProfileForm initial={{ full_name: u.full_name, department: u.department, phone: u.phone }} /></div>
  );
}
