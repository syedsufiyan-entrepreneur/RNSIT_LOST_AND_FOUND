"use client";

import { useEffect, useState } from "react";
import { LogOut, Menu, X } from "lucide-react";
import { ThemeToggle } from "@/components/theme-provider";
import { Logo } from "@/components/logo";
import { SmoothScroll } from "@/components/smooth-scroll";
import { signOut } from "@/actions/auth";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type HeaderUser = { full_name: string; user_code: string } | null;

type NavLink = [href: string, label: string];

/**
 * Public navigation. These pages deliberately use plain anchors instead of
 * `next/link`: a full page load is cheap here, and it keeps the signed-in app
 * layout (and its motion library) out of the public bundle.
 *
 * `user` is resolved on the server, so the header matches the session on first
 * paint (no logged-out flash) and guests still get Login / Sign up.
 */
export function SiteHeader({ user = null }: { user?: HeaderUser }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMobileOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  const links: NavLink[] = user
    ? [["/search", "Browse items"], ["/my-reports", "My Posts"], ["/report/lost", "Post Lost"], ["/report/found", "Post Found"]]
    : [["/search", "Browse items"], ["/safety", "Safety"], ["/admin/login", "Administrator"]];

  const close = () => setMobileOpen(false);

  const authActions = (
    <>
      <a href="/profile" className="truncate text-sm font-semibold text-foreground transition-colors hover:text-accent" title={user?.full_name}>
        {user?.full_name}
      </a>
      <form action={signOut}>
        <button type="submit" className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "w-full justify-start md:w-auto md:justify-center")}>
          <LogOut className="h-4 w-4" aria-hidden /> Logout
        </button>
      </form>
    </>
  );

  const guestActions = (
    <>
      <a href="/register" className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "hidden sm:inline-flex")}>Create account</a>
      <a href="/login" className={buttonVariants({ size: "sm" })}>Login</a>
    </>
  );

  return (
    <>
      <SmoothScroll />
      <header className="glass sticky top-0 z-30 border-b border-border">
        <nav aria-label="Main" className="mx-auto flex h-[62px] max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
          <Logo plain />

          {/* Desktop / large-tablet links */}
          <div className="hidden items-center gap-6 text-sm text-muted-foreground lg:flex">
            {links.map(([href, label]) => (
              <a key={href} href={href} className="whitespace-nowrap transition-colors hover:text-foreground">{label}</a>
            ))}
          </div>

          <div className="flex items-center gap-1 sm:gap-2">
            {user ? (
              <>
                <span className="hidden max-w-[12rem] truncate text-sm font-semibold md:inline">{user.full_name}</span>
                <form action={signOut} className="hidden md:block">
                  <button type="submit" className={buttonVariants({ variant: "ghost", size: "sm" })}>Logout</button>
                </form>
              </>
            ) : guestActions}
            <ThemeToggle />
            <button
              type="button"
              aria-expanded={mobileOpen}
              aria-controls="public-mobile-nav"
              aria-label="Open main navigation"
              onClick={() => setMobileOpen(true)}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-border p-1 hover:bg-muted hover:text-foreground lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden />
            </button>
          </div>
        </nav>
      </header>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Main navigation">
          <button type="button" aria-label="Close navigation" onClick={close} className="absolute inset-0 h-full w-full bg-black/60 backdrop-blur-sm" />
          <div id="public-mobile-nav" className="absolute inset-y-0 right-0 flex w-[min(20rem,calc(100%-3rem))] flex-col overflow-y-auto border-l border-border bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <span className="font-display text-lg font-semibold">Menu</span>
              <button type="button" onClick={close} aria-label="Close navigation" className="grid h-10 w-10 place-items-center rounded-lg border border-border hover:bg-muted">
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>

            {user && (
              <div className="border-b border-border px-5 py-4">
                <p className="truncate text-sm font-semibold">{user.full_name}</p>
                <p className="font-mono text-xs text-muted-foreground">{user.user_code}</p>
              </div>
            )}

            <nav aria-label="Main" className="flex-1 p-3">
              <ul className="space-y-1">
                {links.map(([href, label]) => (
                  <li key={href}>
                    <a href={href} onClick={close} className="block rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">{label}</a>
                  </li>
                ))}
                <li><a href="/safety" onClick={close} className="block rounded-lg px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">Safety</a></li>
              </ul>
            </nav>

            <div className="space-y-2 border-t border-border p-4">
              {user ? (
                <>
                  <a href="/profile" onClick={close} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "w-full")}>My profile</a>
                  {authActions}
                </>
              ) : (
                <div className="grid gap-2">
                  <a href="/login" onClick={close} className={buttonVariants({ size: "sm" })}>Login</a>
                  <a href="/register" onClick={close} className={buttonVariants({ variant: "outline", size: "sm" })}>Create account</a>
                  <a href="/admin/login" onClick={close} className="text-center text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground">Administrator login</a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function Footer() {
  const email = process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "support@example.com";
  return (
    <footer className="border-t border-border bg-surface/40 py-10 text-sm text-muted-foreground">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <p>© {new Date().getFullYear()} RNSIT Lost &amp; Found. For the RNS Institute of Technology community.</p>
        <div className="flex flex-wrap gap-5">
          <a href="/safety" className="transition-colors hover:text-foreground">Safety guidelines</a>
          <a href="/privacy" className="transition-colors hover:text-foreground">Privacy</a>
          <a href={`mailto:${email}`} className="transition-colors hover:text-foreground">Support</a>
        </div>
      </div>
    </footer>
  );
}
