"use client";
import { useRef } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

const LENGTH = 6;

/**
 * Six-box OTP entry with paste, arrow-key and backspace support. Each box keeps
 * its own accessible label, and the parent still owns the joined string.
 */
export function OtpInput({ value, onChange, disabled, invalid }: {
  value: string; onChange: (value: string) => void; disabled?: boolean; invalid?: boolean;
}) {
  const reduce = useReducedMotion();
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const chars = Array.from({ length: LENGTH }, (_, i) => value[i] ?? "");

  const focus = (i: number) => refs.current[Math.max(0, Math.min(LENGTH - 1, i))]?.focus();

  function write(index: number, raw: string) {
    const digit = raw.replace(/\D/g, "").slice(-1);
    const next = [...chars];
    next[index] = digit;
    onChange(next.join("").replace(/\s/g, ""));
    if (digit) focus(index + 1);
  }

  function onPaste(e: React.ClipboardEvent<HTMLInputElement>) {
    const digits = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, LENGTH);
    if (!digits) return;
    e.preventDefault();
    onChange(digits);
    focus(digits.length - 1);
  }

  return (
    <motion.div
      role="group"
      aria-label="6-digit handover code"
      className="flex gap-2"
      animate={!reduce && invalid ? { x: [0, -6, 6, -4, 4, 0] } : { x: 0 }}
      transition={{ duration: 0.35 }}
    >
      {chars.map((char, i) => (
        <motion.input
          key={i}
          ref={(el) => { refs.current[i] = el; }}
          value={char}
          onChange={(e) => write(i, e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !char && i > 0) {
              e.preventDefault();
              const next = [...chars];
              next[i - 1] = "";
              onChange(next.join("").replace(/\s/g, ""));
              focus(i - 1);
            } else if (e.key === "ArrowLeft") { e.preventDefault(); focus(i - 1); }
            else if (e.key === "ArrowRight") { e.preventDefault(); focus(i + 1); }
          }}
          onPaste={onPaste}
          onFocus={(e) => e.currentTarget.select()}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          aria-label={`Digit ${i + 1} of ${LENGTH}`}
          aria-invalid={invalid || undefined}
          disabled={disabled}
          maxLength={1}
          whileTap={reduce ? undefined : { scale: 0.94 }}
          className={cn(
            "h-12 w-10 rounded-xl border border-input bg-surface2/60 text-center font-mono text-2xl font-semibold text-foreground shadow-inner transition-[border-color,box-shadow,transform] focus:border-accent focus:ring-2 focus:ring-accent/25 disabled:opacity-60 sm:h-14 sm:w-12",
            char && "border-accent/60 bg-accent/10",
            invalid && "border-destructive text-destructive focus:border-destructive focus:ring-destructive/25",
          )}
        />
      ))}
    </motion.div>
  );
}
