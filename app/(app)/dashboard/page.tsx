import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { Empty } from "@/components/status";
import { StaggerList } from "@/components/motion";
import { statusLabel, isActive } from "@/lib/status";
import { prisma } from "@/lib/db";
import { formatDateTime } from "@/lib/utils";

export default async function Dashboard() {
  const profile = await requireUser(); const user = profile;
  const [rs, matches, pending, notifs, activity] = await Promise.all([
    prisma.itemReport.findMany({ where: { user_id: user.id }, select: { type: true, status: true } }),
    prisma.itemMatch.count({ where: { status: "suggested", OR: [{ lost: { user_id: user.id } }, { found: { user_id: user.id } }] } }),
    prisma.connectionRequest.count({ where: { recipient_id: user.id, status: "pending" } }),
    prisma.notification.findMany({ where: { user_id: user.id }, orderBy: { created_at: "desc" }, take: 5 }),
    prisma.reportStatusHistory.findMany({ where: { report: { user_id: user.id } }, orderBy: { created_at: "desc" }, take: 6, include: { report: { select: { report_number: true, type: true } } } }),
  ]);
  const stats = [["Lost reports", rs.filter((r) => r.type === "lost").length], ["Found reports", rs.filter((r) => r.type === "found").length], ["Active reports", rs.filter((r) => isActive(r.status)).length],
    ["Potential matches", matches], ["Pending requests", pending], ["Recovered", rs.filter((r) => r.status === "recovered" || r.status === "closed").length]];
  return (
    <div className="space-y-6">
      <div><p className="eyebrow text-accent">Dashboard</p><h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">Welcome, <span className="text-gradient">{profile.full_name || "there"}</span></h1><p className="mt-1 text-sm text-muted-foreground">{profile.email} · ID {profile.user_code}{profile.department ? ` · ${profile.department}` : ""}</p></div>
      <div className="flex flex-wrap gap-2"><Link href="/assistant" className={buttonVariants()}>Ask the FindIt Assistant</Link><Link href="/report/lost" className={buttonVariants({ variant: "outline" })}>Report lost item</Link><Link href="/report/found" className={buttonVariants({ variant: "accent" })}>Report found item</Link><Link href="/search" className={buttonVariants({ variant: "outline" })}>Search items</Link></div>
      <StaggerList className="grid grid-cols-2 gap-3 md:grid-cols-3">{stats.map(([k, v]) => <Card key={k as string} className="hover-lift p-4 motion-safe:hover:-translate-y-0.5"><p className="font-display text-3xl font-bold tracking-tight">{v as number}</p><p className="text-sm text-muted-foreground">{k}</p></Card>)}</StaggerList>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Recent activity</CardTitle></CardHeader><CardContent>
          {activity.length ? <ul className="space-y-2 text-sm">{activity.map((a) => <li key={a.id}><span className="font-medium">{a.report.report_number}</span> — {statusLabel(a.to_status, a.report.type)} <span className="text-xs text-muted-foreground">{formatDateTime(a.created_at)}</span></li>)}</ul>
            : <Empty art="reports" title="No activity yet" hint="Submit a report to get started." />}</CardContent></Card>
        <Card><CardHeader><CardTitle>Notifications</CardTitle></CardHeader><CardContent>
          {notifs.length ? <ul className="space-y-2 text-sm">{notifs.map((n) => <li key={n.id} className={n.read_at ? "text-muted-foreground" : "font-medium"}><Link href={n.link ?? "/notifications"} className="hover:underline">{n.title}</Link></li>)}</ul>
            : <p className="text-sm text-muted-foreground">You are all caught up.</p>}</CardContent></Card>
      </div>
    </div>
  );
}
