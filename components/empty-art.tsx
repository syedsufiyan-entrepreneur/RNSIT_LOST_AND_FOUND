import { Bell, Link2, ListChecks, MessageSquare, PackageSearch } from "lucide-react";
import { cn } from "@/lib/utils";

const KINDS = {
  search: PackageSearch,
  reports: ListChecks,
  messages: MessageSquare,
  notifications: Bell,
  matches: Link2,
  default: PackageSearch,
} as const;

export type EmptyArtKind = keyof typeof KINDS;

/** Lightweight inline illustration for empty lists — no image request, no layout shift. */
export function EmptyArt({ kind = "default", className }: { kind?: EmptyArtKind; className?: string }) {
  const Icon = KINDS[kind] ?? KINDS.default;
  return (
    <div aria-hidden className={cn("relative mx-auto mb-4 grid h-24 w-24 place-items-center", className)}>
      <span className="absolute inset-0 rounded-full bg-accent/10 blur-[1px]" />
      <span className="absolute inset-2 rounded-full border border-dashed border-accent/30" />
      <span className="absolute -right-1 top-1 h-3 w-3 animate-float-slow rounded-full bg-accent/40" />
      <span className="absolute -left-2 bottom-2 h-2 w-2 animate-float-slow rounded-full bg-primary/30 [animation-delay:1.5s]" />
      <Icon className="relative h-9 w-9 text-accent" strokeWidth={1.5} />
    </div>
  );
}
