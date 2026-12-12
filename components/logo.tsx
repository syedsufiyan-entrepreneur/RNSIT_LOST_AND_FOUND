import Link from "next/link";
import { Search } from "lucide-react";

/**
 * Brand mark used by the public header, the signed-in shell and the admin console.
 * `plain` renders a normal anchor: public pages do not use the client router, so
 * they never need to download the app layout's navigation JavaScript.
 */
export function Logo({ plain = false }: { plain?: boolean }) {
  const content = (
    <>
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[image:var(--gradient)] text-white shadow-[0_8px_20px_-10px_rgba(37,117,252,0.8)] motion-safe:transition-transform motion-safe:group-hover:scale-105">
        <Search className="h-4 w-4" aria-hidden />
      </span>
      <span className="truncate">RNSIT Lost &amp; Found</span>
    </>
  );
  const className = "group flex min-w-0 items-center gap-2.5 font-display text-[15px] font-bold tracking-tight";
  return plain ? (
    // Deliberate full-page navigation on public pages: they never mount the app router shell.
    // eslint-disable-next-line @next/next/no-html-link-for-pages
    <a href="/" className={className}>{content}</a>
  ) : (
    <Link prefetch={false} href="/" className={className}>{content}</Link>
  );
}
