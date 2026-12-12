"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { startMfa, verifyMfa } from "@/actions/mfa";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/form";

export function MfaSetup() {
  const router = useRouter();
  const [qr, setQr] = useState<string>(); const [secret, setSecret] = useState<string>();
  const [code, setCode] = useState(""); const [error, setError] = useState<string>(); const [busy, setBusy] = useState(false);
  useEffect(() => { startMfa().then((r) => { if (r.qr) { setQr(r.qr); setSecret(r.secret); } if (r.error) setError(r.error); }); }, []);
  async function verify() {
    setBusy(true); setError(undefined);
    const r = await verifyMfa(code); setBusy(false);
    if (r.error) setError(r.error); else { router.replace("/admin"); router.refresh(); }
  }
  return (
    <div className="space-y-4">
      {qr && <><p className="text-sm">First time: scan this QR code with an authenticator app (Google Authenticator, Microsoft Authenticator, Authy), then enter the 6-digit code.</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qr} alt="MFA QR code" className="h-44 w-44 rounded-xl border border-border bg-white p-2" />
        <p className="break-all text-xs text-muted-foreground">Manual key: {secret}</p></>}
      <div><Label htmlFor="code">6-digit code</Label><Input id="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={code} onChange={(e) => setCode(e.target.value)} /></div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button onClick={verify} disabled={busy || code.replace(/\s/g, "").length < 6}>Verify</Button>
    </div>
  );
}
