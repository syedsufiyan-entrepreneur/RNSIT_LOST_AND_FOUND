import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Empty } from "@/components/status";
import { StaggerList } from "@/components/motion";
import { MarkAllRead } from "@/components/mark-read";
import { Card } from "@/components/ui/card";
import { formatDateTime } from "@/lib/utils";
export default async function Notifications() {
  const user = await requireUser();
  const data = await prisma.notification.findMany({ where: { user_id: user.id }, orderBy: { created_at: "desc" }, take: 100 });
  return (
    <div className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="eyebrow text-accent">Updates</p><h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">Notifications</h1></div><MarkAllRead /></div>
      {data.length ? <StaggerList className="space-y-2">{data.map((n) => <Link key={n.id} href={n.link ?? "#"}><Card className={`p-4 transition-colors hover:border-accent/40 hover:bg-muted/60 ${n.read_at ? "" : "border-accent/40 bg-accent/5"}`}>
        <div className="flex justify-between gap-2"><p className={n.read_at ? "" : "font-semibold"}>{n.title}</p><span className="text-xs text-muted-foreground">{formatDateTime(n.created_at)}</span></div>{n.body && <p className="text-sm text-muted-foreground">{n.body}</p>}</Card></Link>)}</StaggerList>
        : <Empty art="notifications" title="No notifications" hint="Match alerts, requests and status changes will appear here." />}</div>
  );
}
