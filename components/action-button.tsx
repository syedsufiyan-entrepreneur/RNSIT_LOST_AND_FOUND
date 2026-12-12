"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, type ButtonProps } from "@/components/ui/button";
import { toast } from "@/components/toast";
/** Runs a (bound) server action, shows its error, then refreshes the page. */
export function ActionButton({ action, children, confirmText, promptReason, ...p }: Omit<ButtonProps, "onClick"> & {
  action: (reason?: string) => Promise<{ error?: string } | undefined | void>; confirmText?: string; promptReason?: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const router = useRouter();
  return (
    <span className="inline-flex flex-col">
      <Button {...p} disabled={pending || p.disabled} onClick={() => {
        if (confirmText && !window.confirm(confirmText)) return;
        let reason: string | undefined;
        if (promptReason) { const r = window.prompt(promptReason); if (r === null) return; reason = r; }
        start(async () => { const res = await action(reason); if (res && res.error) { setError(res.error); toast(res.error, "error"); } else { setError(undefined); router.refresh(); } });
      }}>{pending ? "Working…" : children}</Button>
      {error && <span role="alert" className="mt-1 max-w-xs text-xs text-destructive">{error}</span>}
    </span>
  );
}
