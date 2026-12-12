"use client";
import { motion, useReducedMotion } from "framer-motion";
import { Check } from "lucide-react";

/** Celebratory confirmation shown when a handover marks both reports recovered. */
export function SuccessCheck({ title, subtitle }: { title: string; subtitle?: string }) {
  const reduce = useReducedMotion();
  return (
    <div role="status" className="relative flex flex-col items-center gap-3 overflow-hidden rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-5 py-6 text-center">
      <div className="relative grid h-16 w-16 place-items-center rounded-full bg-emerald-500 text-white shadow-[0_18px_40px_-18px_rgba(16,185,129,0.8)]">
        {!reduce && [0, 0.45].map((delay) => (
          <motion.span
            key={delay}
            aria-hidden
            className="absolute inset-0 rounded-full border-2 border-emerald-500/50"
            initial={{ scale: 1, opacity: 0.5 }}
            animate={{ scale: 1.55, opacity: 0 }}
            transition={{ duration: 1.5, ease: "easeOut", delay, repeat: 1 }}
          />
        ))}
        <motion.span
          initial={reduce ? false : { scale: 0, rotate: -20 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 360, damping: 18, delay: 0.1 }}
        >
          <Check className="h-8 w-8" strokeWidth={3} aria-hidden />
        </motion.span>
      </div>
      <div>
        <p className="font-display text-lg font-semibold">{title}</p>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
    </div>
  );
}
