import Link from "next/link";
import Image from "next/image";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Empty, StatusBadge } from "@/components/status";
import { ActionButton } from "@/components/action-button";
import { MatchScore } from "@/components/match-score";
import { Reveal, StaggerList } from "@/components/motion";
import { requestConnection, respondConnection, dismissMatch, setHandoverStage, confirmRecovery } from "@/actions/reports";
import { imageUrl } from "@/lib/utils";

const rep = { select: { id: true, report_number: true, item_name: true, image_path: true, status: true, user_id: true, type: true } } as const;
export default async function Matches() {
  const user = await requireUser();
  const mineOnly = { OR: [{ lost: { user_id: user.id } }, { found: { user_id: user.id } }] };
  const [matches, incoming] = await Promise.all([
    prisma.itemMatch.findMany({ where: { status: { in: ["suggested", "requested", "accepted"] }, ...mineOnly }, orderBy: { score: "desc" }, include: { lost: rep, found: rep, connection: { include: { conversation: { select: { id: true } } } } } }),
    prisma.connectionRequest.findMany({ where: { recipient_id: user.id, status: "pending" }, include: { conversation: { select: { id: true } }, match: { include: { lost: { select: { report_number: true } }, found: { select: { report_number: true } } } } } }),
  ]);
  return (
    <div className="space-y-6">
      <div><p className="eyebrow text-accent">Connections</p><h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">Possible <span className="text-gradient">matches</span></h1></div>
      <p className="text-sm text-muted-foreground">The score ranks how similar two reports look. It is a guide, not proof of ownership.</p>
      {incoming.length > 0 && <Reveal><Card className="border-accent/40"><CardContent className="space-y-2 pt-5"><p className="font-semibold">Connection requests for you</p>
        {incoming.map((q) => (
          <div key={q.id} className="flex flex-wrap items-center justify-between gap-2 text-sm"><span>About {q.match.lost.report_number} ↔ {q.match.found.report_number}</span>
            <span className="flex flex-wrap items-center gap-2">{q.conversation && <Link href={`/messages/${q.conversation.id}`} className="inline-flex h-8 items-center rounded-lg border border-border px-3 text-xs font-semibold transition-colors hover:border-accent/50 hover:bg-muted">Open chat</Link>}<ActionButton size="sm" variant="accent" action={respondConnection.bind(null, q.id, true)}>Accept</ActionButton><ActionButton size="sm" variant="outline" action={respondConnection.bind(null, q.id, false)}>Decline</ActionButton></span></div>))}</CardContent></Card></Reveal>}
      {matches.length === 0 ? <Empty art="matches" title="No matches yet" hint="We check every new report against existing ones. You will be notified when something plausible appears." />
        : <StaggerList className="space-y-4">{matches.map((x) => {
          const q = x.connection; const conv = q?.conversation?.id;
          const iAmLost = x.lost.user_id === user.id; const mine = iAmLost ? x.lost : x.found; const theirs = iAmLost ? x.found : x.lost;
          const confirmed = q && (iAmLost ? q.lost_confirmed : q.found_confirmed);
          const breakdown = x.breakdown as Record<string, number>;
          return (
            <Card key={x.id}><CardContent className="grid gap-4 pt-5 md:grid-cols-[1fr_1fr_auto]">
              {[x.lost, x.found].map((r) => <div key={r.id} className="flex gap-3">
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-border bg-muted">{imageUrl(r.image_path) && <Image unoptimized src={imageUrl(r.image_path)!} alt="" fill className="object-cover" sizes="64px" />}</div>
                <div><p className="text-xs text-muted-foreground">{r.type === "lost" ? "Lost" : "Found"} · {r.report_number}</p><Link href={`/reports/${r.id}`} className="font-medium hover:underline">{r.item_name}</Link><div className="mt-1"><StatusBadge status={r.status} type={r.type} /></div></div></div>)}
              <div className="flex items-center gap-3 md:flex-col md:items-end md:gap-1"><MatchScore score={x.score} />
                <p className="max-w-[12rem] text-xs text-muted-foreground md:text-right">{Object.entries(breakdown).map(([k, v]) => `${k.replace("_", "/")} ${v}%`).join(" · ")}</p></div>
              <div className="flex flex-wrap gap-2 md:col-span-3">
                {x.status === "suggested" && <><ActionButton size="sm" action={requestConnection.bind(null, x.id, undefined)}>{iAmLost ? "This is mine" : "Request connection"}</ActionButton><ActionButton size="sm" variant="ghost" action={dismissMatch.bind(null, x.id)}>Not a match</ActionButton></>}
                {x.status === "requested" && <>{conv && <Link href={`/messages/${conv}`} className="inline-flex h-8 items-center rounded-lg border border-border px-3 text-xs font-semibold transition-colors hover:border-accent/50 hover:bg-muted">Open chat</Link>}<Badge tone="warn">{q?.requester_id === user.id ? "Waiting for the other person" : "Respond above"}</Badge></>}
                {x.status === "accepted" && q && <>
                  {conv && <Link href={`/messages/${conv}`} className="inline-flex h-8 items-center rounded-lg border border-border px-3 text-xs font-semibold transition-colors hover:border-accent/50 hover:bg-muted">Open chat</Link>}
                  {mine.status === "connection_accepted" && <ActionButton size="sm" variant="outline" action={setHandoverStage.bind(null, q.id, "verification")}>Start ownership verification</ActionButton>}
                  {mine.status === "verification" && <ActionButton size="sm" variant="outline" confirmText="Confirm that ownership has been verified (not just a description match)?" action={setHandoverStage.bind(null, q.id, "ready_for_handover")}>Verified — ready for handover</ActionButton>}
                  {mine.status === "ready_for_handover" && !confirmed && <ActionButton size="sm" variant="accent" confirmText="Confirm the item has been handed over?" action={confirmRecovery.bind(null, q.id)}>Confirm item recovered</ActionButton>}
                  {confirmed && mine.status === "ready_for_handover" && <Badge tone="info">You confirmed — waiting for {theirs.report_number}&apos;s owner</Badge>}
                </>}
              </div></CardContent></Card>);
        })}</StaggerList>}
    </div>
  );
}
