"use client";

import * as React from "react";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, LayoutDashboard, Link2, Menu, MessageSquare, PackagePlus, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/logo";
import { AppNav } from "@/components/app-nav";
import { Toaster } from "@/components/toast";

/**
 * Client shell for the signed-in app.
 *
 * Mobile/tablet: fixed top bar + bottom tab bar + slide-over menu.
 * Desktop (md+): centred two-column layout with a sticky sidebar, so the
 * content never stretches edge-to-edge or overlaps the navigation.
 */
interface UserProps {
  id: string;
  email: string;
  full_name?: string | null;
  user_code?: string | null;
  department?: string | null;
  phone?: string | null;
  status?: string;
  role?: string;
  mfa_enabled?: boolean;
  unread: number;
}

interface AppShellProps {
  user: UserProps;
  children: React.ReactNode;
}

const BOTTOM = [
  ["/dashboard", "Home", LayoutDashboard],
  ["/search", "Search", Search],
  ["/report/lost", "Post", PackagePlus],
  ["/matches", "Matches", Link2],
  ["/messages", "Messages", MessageSquare],
] as const;

export function AppShell({ user, children }: AppShellProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const name = user.full_name || user.email;
  const initials = (user.full_name || user.email)
    .split(/\s+/)
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  useEffect(() => setMenuOpen(false), [pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuOpen(false); };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = previous; window.removeEventListener("keydown", onKey); };
  }, [menuOpen]);

  return (
    <div className="ambient min-h-screen">
      {/* Mobile / tablet top bar */}
      <header className="fixed inset-x-0 top-0 z-40 flex h-16 items-center justify-between border-b border-border/60 bg-surface/80 px-4 backdrop-blur-xl sm:px-6 md:hidden">
        <div className="flex min-w-0 items-center">
          <Logo />
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Link href="/notifications" aria-label="Notifications" className="relative grid h-10 w-10 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
            <Bell className="h-5 w-5" aria-hidden />
            {user.unread > 0 && <span className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-accent2 px-1 text-[9px] font-bold leading-none text-white">{user.unread > 9 ? "9+" : user.unread}</span>}
          </Link>
          <button
            type="button"
            aria-expanded={menuOpen}
            aria-controls="app-mobile-nav"
            aria-label="Open menu"
            onClick={() => setMenuOpen(true)}
            className="grid h-10 w-10 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <Menu className="h-5 w-5" aria-hidden />
          </button>
        </div>
      </header>

      {/* Desktop sidebar + content */}
      <div className="mx-auto flex w-full max-w-7xl gap-6 px-4 pb-28 pt-20 sm:px-6 md:gap-8 md:pb-12 md:pt-6 lg:gap-10 lg:px-8">
        <aside className="hidden shrink-0 md:block md:w-56 lg:w-64">
          <div className="sticky top-6 space-y-4">
            <div className="rounded-2xl border border-border bg-surface/70 p-3 shadow-card">
              <Logo />
              <div className="mt-3 flex items-center gap-2.5 border-t border-border pt-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[image:var(--gradient)] text-xs font-bold text-white">{initials}</span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{name}</p>
                  <p className="truncate font-mono text-[10px] text-muted-foreground">{user.user_code ?? user.email}</p>
                </div>
              </div>
            </div>
            <div className="rounded-2xl border border-border bg-surface/70 p-2 shadow-card">
              <AppNav unread={user.unread} />
            </div>
          </div>
        </aside>

        <main id="main" className="min-w-0 flex-1">{children}</main>
      </div>

      {/* Mobile / tablet bottom tab bar */}
      <nav aria-label="Quick navigation" className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_30px_-20px_rgba(0,0,0,0.5)] backdrop-blur-xl md:hidden">
        <ul className="mx-auto flex h-16 max-w-md items-center justify-around px-2">
          {BOTTOM.map(([href, label, Icon]) => {
            const active = pathname === href || (href !== "/dashboard" && pathname.startsWith(`${href}/`));
            return (
              <li key={href} className="flex-1">
                <Link href={href} aria-current={active ? "page" : undefined} className={cn("flex flex-col items-center gap-0.5 rounded-lg px-1 py-1 text-[10px] font-medium transition-colors", active ? "text-accent" : "text-muted-foreground hover:text-foreground")}>
                  <Icon className="h-5 w-5" aria-hidden />
                  <span>{label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Mobile / tablet slide-over menu */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Signed-in navigation">
          <button type="button" aria-label="Close menu" onClick={() => setMenuOpen(false)} className="absolute inset-0 h-full w-full bg-black/60 backdrop-blur-sm" />
          <div id="app-mobile-nav" className="absolute inset-y-0 right-0 flex w-[min(20rem,calc(100%-3rem))] flex-col overflow-y-auto border-l border-border bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{name}</p>
                <p className="truncate font-mono text-[11px] text-muted-foreground">{user.user_code ?? user.email}</p>
              </div>
              <button type="button" onClick={() => setMenuOpen(false)} aria-label="Close menu" className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-border hover:bg-muted">
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
            <div className="p-2"><AppNav unread={user.unread} /></div>
          </div>
        </div>
      )}

      <Toaster />
    </div>
  );
}
