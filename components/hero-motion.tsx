/**
 * Hero entrance primitives.
 *
 * These are intentionally CSS-only: the headline is the largest contentful paint
 * on mobile, so it must be paintable before any client JavaScript hydrates.
 * Reduced motion is handled globally in `app/globals.css`.
 */
export function HeroMotion({ children }: { children: React.ReactNode }) {
  return <div>{children}</div>;
}

export function HeroItem({ children, className, delay = 0 }: {
  children: React.ReactNode; className?: string; delay?: number;
}) {
  // The first item holds the headline (the mobile LCP element). Keep it static so
  // it is painted immediately; later items rise in with a small stagger.
  if (!delay) return <div className={className}>{children}</div>;
  return (
    <div className={className ? `animate-rise ${className}` : "animate-rise"} style={{ animationDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

/** Soft drifting colour behind the hero. Decorative only.
 *  Radial gradients are used instead of a large `blur` filter: they look the same
 *  and are far cheaper to rasterise on low-end phones.
 */
export function HeroOrbs() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 hidden overflow-hidden md:block">
      <div
        className="animate-float-slow absolute -left-24 top-10 h-72 w-72 rounded-full opacity-80"
        style={{ background: "radial-gradient(closest-side, rgba(124,111,224,0.34), rgba(124,111,224,0))" }}
      />
      <div
        className="animate-float-slow absolute -right-16 top-1/3 h-80 w-80 rounded-full opacity-80"
        style={{ background: "radial-gradient(closest-side, rgba(37,117,252,0.34), rgba(37,117,252,0))", animationDelay: "-4s", animationDuration: "11s" }}
      />
      <div
        className="animate-float-slow absolute bottom-0 left-1/3 h-56 w-56 rounded-full opacity-60"
        style={{ background: "radial-gradient(closest-side, rgba(34,211,238,0.18), rgba(34,211,238,0))", animationDelay: "-2s", animationDuration: "13s" }}
      />
    </div>
  );
}
