import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/utils";
export default async function AdminConnections() {
  await requireAdmin();
  const data = await prisma.connectionRequest.findMany({ orderBy: { created_at: "desc" }, take: 100, include: { match: { include: { lost: { select: { report_number: true, status: true } }, found: { select: { report_number: true, status: true } } } } } });
  return (
    <div className="space-y-4"><div><p className="eyebrow text-accent">Admin console</p><h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">Matches &amp; connections</h1></div><p className="text-sm text-muted-foreground">Oversight only: administrators cannot read private messages.</p>
      <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-card"><table className="data-table"><thead><tr>{["Lost", "Found", "Score", "Request", "Recovery confirmations", "Created"].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
        <tbody>{data.map((c) => <tr key={c.id}><td className="p-3">{c.match.lost?.report_number}<br /><span className="text-xs text-muted-foreground">{c.match.lost?.status}</span></td><td className="p-3">{c.match.found?.report_number}<br /><span className="text-xs text-muted-foreground">{c.match.found?.status}</span></td>
          <td className="p-3">{Math.round(c.match.score ?? 0)}</td><td className="p-3"><Badge tone={c.status === "accepted" ? "success" : c.status === "pending" ? "warn" : "neutral"}>{c.status}</Badge></td><td className="p-3">Lost: {c.lost_confirmed ? "yes" : "no"} · Found: {c.found_confirmed ? "yes" : "no"}</td><td className="p-3">{formatDateTime(c.created_at)}</td></tr>)}
          {!data.length && <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">No connection requests yet.</td></tr>}</tbody></table></div></div>
  );
}
