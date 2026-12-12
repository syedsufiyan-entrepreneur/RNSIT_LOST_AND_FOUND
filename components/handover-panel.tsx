"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { OtpInput } from "@/components/otp-input";
import { SuccessCheck } from "@/components/success-check";
import { toast } from "@/components/toast";
import { setHandoverStage, createHandoverOtp, confirmHandoverOtp } from "@/actions/reports";

export function HandoverPanel({ requestId, role, stage }: { requestId: string; role: "lost" | "found"; stage: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [code, setCode] = useState<string>();
  const [entered, setEntered] = useState("");
  const reduce = useReducedMotion();
  const router = useRouter();

  function go(fn: () => Promise<{ error?: string } | void>, successMessage?: string) {
    start(async () => {
      const r = await fn();
      if (r && r.error) { setError(r.error); toast(r.error, "error"); }
      else {
        setError(undefined);
        if (successMessage) toast(successMessage, "success");
        router.refresh();
      }
    });
  }

  if (stage === "recovered") return (
    <SuccessCheck title="Item recovered" subtitle="The one-time code confirmed the handover. Thank you for keeping it safe." />
  );

  if (stage === "connection_accepted") return (
    <Button size="sm" variant="outline" disabled={pending} onClick={() => go(() => setHandoverStage(requestId, "verification"))}>
      Start ownership verification
    </Button>
  );

  if (stage === "verification") return (
    <Button size="sm" variant="accent" disabled={pending} onClick={() => {
      if (window.confirm("Confirm that ownership has been verified (not just a description match)?")) go(() => setHandoverStage(requestId, "ready_for_handover"));
    }}>
      Verified — ready for handover
    </Button>
  );

  if (stage !== "ready_for_handover") return null;

  if (role === "lost") return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        At the meeting, show this 6-digit code to the finder. It is valid for 30 minutes; generate a new one if it expires.
      </p>
      <div aria-live="polite">
        {code ? (
          <motion.div key={code} initial={reduce ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
            <div className="flex gap-1.5" aria-label={`Handover code ${code.split("").join(" ")}`}>
              {code.split("").map((digit, i) => (
                <motion.span
                  key={i}
                  initial={reduce ? false : { opacity: 0, y: 8, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ delay: reduce ? 0 : i * 0.05, duration: 0.25 }}
                  className="grid h-12 w-9 place-items-center rounded-lg border border-accent/40 bg-accent/10 font-mono text-2xl font-bold text-accent shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] sm:h-14 sm:w-11"
                  aria-hidden
                >
                  {digit}
                </motion.span>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Share it only with the finder, in person.</p>
          </motion.div>
        ) : (
          <p className="text-sm text-muted-foreground">No code shown yet.</p>
        )}
      </div>
      <Button size="sm" variant="accent" disabled={pending} onClick={() => {
        start(async () => {
          const r = await createHandoverOtp(requestId);
          if (r.error) { setError(r.error); toast(r.error, "error"); }
          else { setError(undefined); setCode(r.code); toast("Handover code generated", "success"); }
        });
      }}>
        {code ? "Show a new code" : "Show handover code"}
      </Button>
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    </div>
  );

  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); go(() => confirmHandoverOtp(requestId, entered.trim()), "Handover confirmed — item recovered"); }}>
      <p className="text-sm text-muted-foreground">
        Ask the owner for their 6-digit code, enter it here, then confirm the item has been handed over.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <OtpInput value={entered} onChange={(value) => { setEntered(value); setError(undefined); }} disabled={pending} invalid={!!error} />
        <Button type="submit" size="sm" disabled={pending || entered.length !== 6}>Mark as handed over</Button>
      </div>
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
    </form>
  );
}
