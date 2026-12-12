import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Input, Select } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/status";
import { Badge } from "@/components/ui/badge";
import { ReportActions } from "@/components/admin-actions";
import { formatDate } from "@/lib/utils";

const PER = 20;
const STATUSES = ["searching", "match_found", "connection_requested", "connection_accepted", "verification", "ready_for_handover", "recovered", "closed", "cancelled", "rejected"];
export default async function AdminReports({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const q = (sp.q ?? "").trim().slice(0, 60);
  const where: Prisma.ItemReportWhereInput = { ...(sp.type === "lost" || sp.type === "found" ? { type: sp.type } : {}), ...(STATUSES.includes(sp.status ?? "") ? { status: sp.status as never } : {}),
    ...(q ? { OR: [{ report_number: { contains: q, mode: "insensitive" } }, { item_name: { contains: q, mode: "insensitive" } }] } : {}) };
  const [rows, total] = await Promise.all([
    prisma.itemReport.findMany({ where, orderBy: sp.sort === "created" ? { created_at: "desc" } : { updated_at: "desc" }, skip: (page - 1) * PER, take: PER, include: { user: { select: { full_name: true, user_code: true } }, _count: { select: { lost_matches: true, found_matches: true } } } }),
    prisma.itemReport.count({ where }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PER));
  const qs = (n: number) => { const p = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][]); p.set("page", String(n)); return `/admin/reports?${p}`; };
  return (
    <div className="space-y-4"><div><p className="eyebrow text-accent">Admin console</p><h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">Reports</h1></div>
      <form className="flex flex-wrap gap-2"><Input name="q" defaultValue={sp.q} placeholder="Report ID or item" className="w-56" aria-label="Search" />
        <Select name="type" defaultValue={sp.type ?? ""} className="w-32" aria-label="Type"><option value="">All types</option><option value="lost">Lost</option><option value="found">Found</option></Select>
        <Select name="status" defaultValue={sp.status ?? ""} className="w-48" aria-label="Status"><option value="">All statuses</option>{STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, " ")}</option>)}</Select>
        <Select name="sort" defaultValue={sp.sort ?? "updated"} className="w-40" aria-label="Sort"><option value="updated">Last updated</option><option value="created">Submitted</option></Select><Button type="submit">Filter</Button></form>
      <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-card"><table className="data-table"><thead><tr>{["Report", "Item", "Type", "Reporter", "Submitted", "Status", "Matches", "Updated", "Moderation / actions"].map((h) => <th key={h} className="p-3 font-semibold">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id}><td className="p-3"><Link className="text-accent underline underline-offset-4" href={`/reports/${r.id}`}>{r.report_number}</Link></td><td className="p-3">{r.item_name}</td><td className="p-3 capitalize">{r.type}</td>
          <td className="p-3">{r.user.full_name || "—"}<br /><span className="text-xs text-muted-foreground">{r.user.user_code}</span></td><td className="p-3">{formatDate(r.created_at)}</td><td className="p-3"><StatusBadge status={r.status} type={r.type} /></td><td className="p-3">{r._count.lost_matches + r._count.found_matches}</td><td className="p-3">{formatDate(r.updated_at)}</td>
          <td className="space-y-1 p-3"><Badge tone={r.moderation === "flagged" || r.moderation === "removed" ? "danger" : r.moderation === "approved" ? "success" : "warn"}>{r.moderation}</Badge><ReportActions id={r.id} moderation={r.moderation} status={r.status} /></td></tr>)}
          {rows.length === 0 && <tr><td colSpan={9} className="p-8 text-center text-muted-foreground">No reports match these filters.</td></tr>}</tbody></table></div>
      <nav aria-label="Pagination" className="flex items-center justify-between text-sm">{page > 1 ? <Link href={qs(page - 1)} className="text-accent underline underline-offset-4">Previous</Link> : <span />}<span className="text-muted-foreground">Page {page} of {pages} · {total} reports</span>{page < pages ? <Link href={qs(page + 1)} className="text-accent underline underline-offset-4">Next</Link> : <span />}</nav></div>
  );
}
