"use client";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Info, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

type Tone = "success" | "error" | "info";
type ToastItem = { id: number; message: string; tone: Tone };

const EVENT = "rnsit:toast";

/** Fire a toast from any client component. No provider hook required. */
export function toast(message: string, tone: Tone = "info") {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<Omit<ToastItem, "id">>(EVENT, { detail: { message, tone } }));
}

const ICONS = { success: CheckCircle2, error: XCircle, info: Info } as const;
const TONES = {
  success: "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-100",
  error: "border-destructive/30 bg-destructive/10 text-destructive",
  info: "border-border bg-card text-card-foreground",
} as const;

/**
 * Lightweight toast stack. Animation is CSS-only so the root layout does not
 * need to pull a motion library into every page (including the public landing).
 */
export function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);
  const next = useRef(0);

  useEffect(() => {
    const onToast = (event: Event) => {
      const detail = (event as CustomEvent<Omit<ToastItem, "id">>).detail;
      if (!detail?.message) return;
      const id = ++next.current;
      setItems((list) => [...list.slice(-2), { id, ...detail }]);
      window.setTimeout(() => setItems((list) => list.filter((item) => item.id !== id)), 4200);
    };
    window.addEventListener(EVENT, onToast);
    return () => window.removeEventListener(EVENT, onToast);
  }, []);

  return (
    <div aria-live="polite" aria-atomic="false" className="pointer-events-none fixed inset-x-4 bottom-4 z-[60] flex flex-col items-center gap-2 sm:left-auto sm:right-6 sm:items-end">
      {items.map((item) => {
        const Icon = ICONS[item.tone];
        return (
          <div
            key={item.id}
            className={cn("toast-in pointer-events-auto flex w-full max-w-sm items-start gap-2 rounded-xl border px-4 py-3 text-sm shadow-lift backdrop-blur-md", TONES[item.tone])}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <p className="min-w-0 break-words">{item.message}</p>
          </div>
        );
      })}
    </div>
  );
}
