"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LayoutDashboard, Search, PackageX, PackageCheck, ListChecks, Link2, MessageSquare, Bell, User, LogOut, Bot } from "lucide-react";
import { signOut } from "@/actions/auth";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/theme-provider";

const ITEMS = [["/dashboard", "Dashboard", LayoutDashboard], ["/assistant", "FindIt Assistant", Bot], ["/search", "Search", Search], ["/report/lost", "Report Lost", PackageX], ["/report/found", "Report Found", PackageCheck],
  ["/my-reports", "My Reports", ListChecks], ["/matches", "Matches", Link2], ["/messages", "Messages", MessageSquare], ["/notifications", "Notifications", Bell], ["/profile", "Profile", User]] as const;

export function AppNav({ unread }: { unread: number }) {
  const path = usePathname();
  const [count, setCount] = useState(unread);
  useEffect(() => setCount(unread), [unread]);
  useEffect(() => {   // near-real-time unread badge: checks every 60 s while the tab is visible
    const tick = async () => { if (document.hidden) return; try { const r = await fetch("/api/unread", { cache: "no-store" }); if (r.ok) setCount((await r.json()).count); } catch { /* offline */ } };
    const id = setInterval(tick, 60000); return () => clearInterval(id);
  }, []);
  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {ITEMS.map(([href, label, Icon]) => {
        const active = path === href || (href !== "/dashboard" && path.startsWith(`${href}/`));
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}
            className={cn("flex items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground", active && "bg-[image:var(--gradient)] text-white shadow-[0_10px_24px_-14px_rgba(37,117,252,0.8)] hover:text-white")}>
            <Icon className="h-4 w-4 shrink-0" aria-hidden />{label}
            {href === "/notifications" && count > 0 && <span className={cn("ml-auto rounded-full bg-accent2 px-2 py-0.5 text-[10px] font-bold text-white", active && "bg-white/20")}>{count}</span>}
          </Link>
        );
      })}
      <form action={signOut} className="mt-1 border-t border-border pt-2">
        <button type="submit" className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
          <LogOut className="h-4 w-4 shrink-0" aria-hidden />Logout
        </button>
      </form>
      <div className="mt-1"><ThemeToggle /></div>
    </nav>
  );
}
