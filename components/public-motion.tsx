import * as React from "react";

/**
 * Motion primitives for public pages.
 *
 * Scroll reveals use CSS scroll-driven animations (`animation-timeline: view()`),
 * so they cost no client JavaScript and do not delay hydration or LCP. Browsers
 * without support simply render the content normally; reduced-motion users get
 * static content through the global media query.
 */
export function Reveal({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={className ? `scroll-reveal ${className}` : "scroll-reveal"}>{children}</div>;
}

/** Wraps list children so each one reveals as it enters the viewport. */
export function StaggerList({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      {React.Children.map(children, (child) => <div className="scroll-reveal">{child}</div>)}
    </div>
  );
}
