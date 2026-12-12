"use client";
import { motion, useReducedMotion } from "framer-motion";

const RADIUS = 26;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** Animated 0–100 match ring. The number stays readable even with motion disabled. */
export function MatchScore({ score }: { score: number }) {
  const reduce = useReducedMotion();
  const value = Math.max(0, Math.min(100, Math.round(score)));
  const offset = CIRCUMFERENCE - (value / 100) * CIRCUMFERENCE;
  return (
    <div className="relative grid h-20 w-20 place-items-center" role="img" aria-label={`Match score ${value} out of 100`}>
      <svg viewBox="0 0 64 64" className="h-20 w-20 -rotate-90" aria-hidden>
        <circle cx="32" cy="32" r={RADIUS} fill="none" strokeWidth="6" className="stroke-surface3" />
        {reduce ? (
          <circle cx="32" cy="32" r={RADIUS} fill="none" strokeWidth="6" strokeLinecap="round" strokeDasharray={CIRCUMFERENCE} strokeDashoffset={offset} className="stroke-accent [filter:drop-shadow(0_0_5px_rgba(124,111,224,0.55))]" />
        ) : (
          <motion.circle
            cx="32" cy="32" r={RADIUS} fill="none" strokeWidth="6" strokeLinecap="round"
            className="stroke-accent [filter:drop-shadow(0_0_5px_rgba(124,111,224,0.55))]"
            strokeDasharray={CIRCUMFERENCE}
            initial={{ strokeDashoffset: CIRCUMFERENCE }}
            whileInView={{ strokeDashoffset: offset }}
            viewport={{ once: true }}
            transition={{ duration: 1, ease: "easeOut" }}
          />
        )}
      </svg>
      <div className="absolute text-center leading-none">
        <span className="font-display text-xl font-bold">{value}</span>
        <span className="block text-[10px] text-muted-foreground">/100</span>
      </div>
    </div>
  );
}
