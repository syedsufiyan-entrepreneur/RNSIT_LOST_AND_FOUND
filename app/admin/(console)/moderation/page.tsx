import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ModerationActions } from "@/components/admin-actions";
import { formatDateTime } from "@/lib/utils";
export default async function AdminModeration() {
  await requireAdmin();
  const data = await prisma.moderationReport.findMany({ orderBy: { created_at: "desc" }, take: 100, include: { reporter: { select: { full_name: true } } } });
  return (
    <div className="space-y-4"><div><p className="eyebrow text-accent">Admin console</p><h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">Moderation reports</h1></div>
      <p className="text-sm text-muted-foreground">Flag or remove listings from the <Link href="/admin/reports" className="text-accent underline underline-offset-4">Reports</Link> page. Conversation reports show only the report text; private messages stay private.</p>
      {data.map((m) => <div key={m.id} className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-border bg-card p-4 shadow-card"><div className="text-sm"><p className="font-medium">{m.target_type} · {m.status}</p><p className="text-muted-foreground">{m.reason}</p>
        <p className="text-xs text-muted-foreground">By {m.reporter.full_name || "user"} · {formatDateTime(m.created_at)} · target {m.target_type === "report" ? <Link className="text-accent underline underline-offset-4" href={`/reports/${m.target_id}`}>{m.target_id.slice(0, 8)}</Link> : m.target_id.slice(0, 8)}</p></div>
        {m.status === "open" && <ModerationActions id={m.id} />}</div>)}
      {!data.length && <p className="rounded-2xl border border-dashed border-border p-8 text-center text-muted-foreground">No moderation reports.</p>}</div>
  );
}
