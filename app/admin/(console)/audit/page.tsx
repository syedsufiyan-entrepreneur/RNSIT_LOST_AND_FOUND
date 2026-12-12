import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatDateTime } from "@/lib/utils";
export default async function Audit() {
  await requireAdmin();
  const data = await prisma.auditLog.findMany({ orderBy: { created_at: "desc" }, take: 200, include: { admin: { select: { full_name: true, email: true } } } });
  return (
    <div className="space-y-4"><div><p className="eyebrow text-accent">Admin console</p><h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">Audit log</h1></div>
      <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-card"><table className="data-table"><thead><tr>{["When", "Administrator", "Action", "Entity", "Reason"].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
        <tbody>{data.map((l) => <tr key={l.id}><td className="p-3 whitespace-nowrap">{formatDateTime(l.created_at)}</td><td className="p-3">{l.admin?.full_name || l.admin?.email || "system"}</td><td className="p-3">{l.action}</td><td className="p-3">{l.entity_type} {l.entity_id?.slice(0, 8)}</td><td className="p-3">{l.reason ?? "—"}</td></tr>)}
          {!data.length && <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">No administrative actions logged yet.</td></tr>}</tbody></table></div></div>
  );
}
