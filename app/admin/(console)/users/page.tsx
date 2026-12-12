import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Input } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { UserActions } from "@/components/admin-actions";
import { formatDate } from "@/lib/utils";
export default async function AdminUsers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 60);
  const users = await prisma.user.findMany({ where: q ? { OR: [{ full_name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { user_code: { contains: q, mode: "insensitive" } }] } : {},
    orderBy: { created_at: "desc" }, take: 50, include: { _count: { select: { reports: true } } } });
  const count = (id: string) => users.find((u) => u.id === id)?._count.reports ?? 0;
  return (
    <div className="space-y-4"><div><p className="eyebrow text-accent">Admin console</p><h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">Users</h1></div>
      <form className="flex gap-2"><Input name="q" defaultValue={sp.q} placeholder="Name, email or user ID" className="max-w-sm" aria-label="Search users" /><Button type="submit">Search</Button></form>
      <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-card"><table className="data-table"><thead><tr>{["User", "Email", "Department", "Reports", "Joined", "Status", "Action"].map((h) => <th key={h} className="p-3">{h}</th>)}</tr></thead>
        <tbody>{users.map((u) => <tr key={u.id}><td className="p-3">{u.full_name || "—"}<br /><span className="text-xs text-muted-foreground">{u.user_code}</span></td><td className="p-3">{u.email}</td><td className="p-3">{u.department ?? "—"}</td><td className="p-3">{count(u.id)}</td><td className="p-3">{formatDate(u.created_at)}</td>
          <td className="p-3"><Badge tone={u.status === "active" ? "success" : "danger"}>{u.status}</Badge>{u.role === "admin" && <Badge tone="info" className="ml-1">admin</Badge>}</td><td className="p-3">{u.role !== "admin" && <UserActions id={u.id} status={u.status} />}</td></tr>)}
          {!users.length && <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">No users found.</td></tr>}</tbody></table></div></div>
  );
}
