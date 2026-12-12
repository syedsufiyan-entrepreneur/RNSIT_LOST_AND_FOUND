"use client";
import { useState, useTransition } from "react";
import { updateProfile } from "@/actions/reports";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/form";
import { toast } from "@/components/toast";
export function ProfileForm({ initial }: { initial: { full_name: string; department: string | null; phone: string | null } }) {
  const [msg, setMsg] = useState<{ ok: boolean; text: string }>();
  const [pending, start] = useTransition();
  return (
    <form className="max-w-md space-y-4" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget);
      start(async () => { const r = await updateProfile({ full_name: String(fd.get("full_name")), department: String(fd.get("department") ?? ""), phone: String(fd.get("phone") ?? "") }); setMsg(r.error ? { ok: false, text: r.error } : { ok: true, text: "Profile saved." }); if (r.error) toast(r.error, "error"); else toast("Profile saved", "success"); }); }}>
      <div><Label htmlFor="full_name">Full name</Label><Input id="full_name" name="full_name" defaultValue={initial.full_name} required /></div>
      <div><Label htmlFor="department">Department</Label><Input id="department" name="department" defaultValue={initial.department ?? ""} /></div>
      <div><Label htmlFor="phone">Phone (private, optional)</Label><Input id="phone" name="phone" defaultValue={initial.phone ?? ""} inputMode="tel" /></div>
      {msg && <p role="status" className={msg.ok ? "text-sm text-emerald-700 dark:text-emerald-300" : "text-sm text-destructive"}>{msg.text}</p>}
      <Button type="submit" disabled={pending}>Save profile</Button>
    </form>
  );
}
