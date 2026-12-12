"use client";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** Accessible disclosure list. Height is animated with a CSS grid transition, no JS motion library. */
export function Faq({ items }: { items: [string, string][] }) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="mt-5 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-card">
      {items.map(([question, answer], i) => {
        const isOpen = open === i;
        return (
          <div key={question}>
            <button
              type="button"
              id={`faq-button-${i}`}
              aria-expanded={isOpen}
              aria-controls={`faq-panel-${i}`}
              onClick={() => setOpen(isOpen ? null : i)}
              className="flex w-full items-center justify-between gap-3 p-4 text-left font-medium transition-colors hover:bg-muted/60 sm:p-5"
            >
              <span>{question}</span>
              <ChevronDown className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-300", isOpen && "rotate-180 text-accent")} aria-hidden />
            </button>
            <div id={`faq-panel-${i}`} role="region" aria-labelledby={`faq-button-${i}`} className={cn("grid transition-[grid-template-rows] duration-300", isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
              <div className="overflow-hidden">
                <p className="px-4 pb-4 text-sm text-muted-foreground sm:px-5 sm:pb-5">{answer}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
