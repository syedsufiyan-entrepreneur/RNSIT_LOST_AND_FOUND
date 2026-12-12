import { cn } from "@/lib/utils";

const tones = {
  info: "border border-cyan-500/25 bg-cyan-500/10 text-cyan-700 dark:text-cyan-200",
  success: "border border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200",
  warn: "border border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-200",
  danger: "border border-red-500/25 bg-red-500/10 text-red-700 dark:text-red-200",
  neutral: "border border-border bg-muted text-muted-foreground",
};

export function Badge({ tone = "neutral", className, children }: { tone?: keyof typeof tones; className?: string; children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide", tones[tone], className)}>
      {children}
    </span>
  );
}
