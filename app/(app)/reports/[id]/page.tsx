import Image from "next/image";
import Link from "next/link";
import { MessageOwnerButton } from "@/components/messages/MessageOwnerButton";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge, Timeline } from "@/components/status";
import { ActionButton } from "@/components/action-button";
import { cancelReport, claimFoundReport, reportContent, autoSendClaimRequest } from "@/actions/reports";
import { redirect } from "next/navigation";
import { categoryLabel } from "@/lib/constants";
import { isActive } from "@/lib/status";
import { formatDate, imageUrl } from "@/lib/utils";
import { uuid } from "@/lib/validation";

export default async function ReportDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const user = await requireUser();
  const r = await prisma.itemReport.findUnique({ where: { id: id }, include: { secret: true, history: { orderBy: { created_at: "asc" } } } });
  const mine = r?.user_id === user.id; const isAdmin = user.role === "admin";
  // Others may only see active, non-flagged listings (same rule as search).
  const visible = r && (mine || isAdmin || (["pending", "approved"].includes(r.moderation) && isActive(r.status)));
  if (!r || !visible) notFound();
  const matchCount = mine ? await prisma.itemMatch.count({ where: { OR: [{ lost_report_id: r.id }, { found_report_id: r.id }] } }) : 0;
  // A visitor looking at a found item that matches one of their lost reports can claim it and start chatting.
  const claim = !mine && r.type === "found"
    ? await prisma.itemMatch.findFirst({
        where: { found_report_id: r.id, lost: { user_id: user.id }, status: { in: ["suggested", "requested", "accepted"] } },
        include: { connection: { include: { conversation: { select: { id: true } } } } },
        orderBy: { score: "desc" },
      }) : null;
  const claimConv = claim?.connection?.conversation?.id;
  const img = imageUrl(r.image_path);
  const rows: [string, string | null][] = [["Category", categoryLabel(r.category)], ["Colour", r.color], ["Brand", r.brand], ["Location", r.location], ["Date", formatDate(r.event_date) + (r.event_time ? ` · ${r.event_time}` : "")], ["Distinguishing features", r.distinguishing_features]];
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center gap-3"><h1 className="font-display text-3xl font-semibold tracking-tight">{r.item_name}</h1><StatusBadge status={r.status} type={r.type} /></div>
      <p className="text-sm text-muted-foreground">Report {r.report_number} · {r.type === "lost" ? "Lost" : "Found"} item</p>
      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <Card><CardContent className="space-y-3 pt-5">
          {img && <div className="relative h-64 overflow-hidden rounded-xl border border-border"><Image unoptimized src={img} alt={`Photo of ${r.item_name}`} fill className="object-cover" sizes="(max-width:1024px) 100vw, 50vw" /></div>}
          <p className="text-sm">{r.description}</p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">{rows.filter(([, v]) => v).map(([k, v]) => <div key={k} className="contents"><dt className="text-muted-foreground">{k}</dt><dd>{v}</dd></div>)}</dl>
          {(mine || isAdmin) && r.secret && <div className="rounded-xl border border-border bg-surface2/60 p-3 text-sm"><p className="font-medium">Private notes (only the reporter and administrators)</p>{r.secret.verification_info && <p>Verification: {r.secret.verification_info}</p>}{r.secret.handover_location && <p>Item location: {r.secret.handover_location}</p>}{r.secret.contact_preference && <p>Preferred contact: {r.secret.contact_preference}</p>}</div>}
        </CardContent></Card>
        <div className="space-y-4">
          {mine && <Card><CardHeader><CardTitle>Progress</CardTitle></CardHeader><CardContent><Timeline rows={r.history} type={r.type} /></CardContent></Card>}
          <Card><CardHeader><CardTitle>Ownership</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap items-center gap-2 pt-5">
            {mine && isActive(r.status) && <ActionButton variant="outline" size="sm" action={cancelReport.bind(null, r.id)} confirmText="Cancel this report? This cannot be undone.">Cancel report</ActionButton>}
            {!mine && r.type === "found" && claimConv && <Link href={`/messages/${claimConv}`} className="inline-flex h-9 items-center rounded-lg border border-border px-3 text-sm font-semibold transition-colors hover:border-accent/50 hover:bg-muted">Open chat</Link>}
            {!mine && r.type === "found" && claim && !claimConv && <ActionButton variant="accent" size="sm" action={claimFoundReport.bind(null, r.id)}>This is mine</ActionButton>}
            {!mine && r.type === "found" && !claim && (
  <p className="mt-3">
    <MessageOwnerButton reportId={r.id} />
  </p>
)}
            {!mine && <ActionButton variant="ghost" size="sm" promptReason="Why are you reporting this listing?" action={async (reason) => { "use server"; return reportContent("report", r.id, reason ?? ""); }}>Report this listing</ActionButton>}
          </CardContent></Card>
        </div>
      </div>
    </div>
  );
}