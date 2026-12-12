import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { Logo } from "@/components/logo";
import { signOut } from "@/actions/auth";
import { ThemeToggle } from "@/components/theme-provider";
export const dynamic = "force-dynamic";
const LINKS = [["/admin", "Overview"], ["/admin/users", "Users"], ["/admin/reports", "Reports"], ["/admin/connections", "Connections"], ["/admin/moderation", "Moderation"], ["/admin/audit", "Audit log"], ["/admin/system", "System"]];
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireAdmin();
  return (
    <div className="ambient min-h-screen">
      <header className="glass sticky top-0 z-30 border-b border-border">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3"><Logo /><span className="rounded-full border border-accent/30 bg-accent/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-accent">Admin</span></div>
          <nav aria-label="Admin" className="flex flex-wrap items-center gap-1 text-sm">
            {LINKS.map(([h, l]) => <Link key={h} href={h} className="rounded-lg px-3 py-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">{l}</Link>)}
            <span className="mx-1 hidden h-5 w-px bg-border sm:block" aria-hidden />
            <ThemeToggle />
            <form action={signOut}><button className="rounded-lg px-3 py-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">Sign out ({profile.full_name || profile.email})</button></form>
          </nav>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-7xl px-4 py-6">{children}</main>
    </div>
  );
}
