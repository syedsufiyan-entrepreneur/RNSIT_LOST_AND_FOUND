import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Chat } from "@/components/chat";
import { ActionButton } from "@/components/action-button";
import { HandoverPanel } from "@/components/handover-panel";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { blockUser, reportContent } from "@/actions/reports";
import { statusLabel } from "@/lib/status";
import { uuid } from "@/lib/validation";

export default async function Conversation({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const user = await requireUser();
  const mine = await prisma.conversationParticipant.findUnique({ where: { conversation_id_user_id: { conversation_id: id, user_id: user.id } } });
  if (!mine) notFound();   // not a participant (administrators cannot read private chats either)
  const [other, msgs, conv] = await Promise.all([
    prisma.conversationParticipant.findFirst({ where: { conversation_id: id, user_id: { not: user.id } }, include: { user: { select: { id: true, full_name: true } } } }),
    prisma.message.findMany({ where: { conversation_id: id }, orderBy: { created_at: "asc" }, take: 500 }),
    prisma.conversation.findUnique({
      where: { id: id },
      include: { connection: { include: { match: { include: { lost: { select: { user_id: true, status: true } }, found: { select: { user_id: true, status: true } } } } } } },
    }),
  ]);
  await prisma.conversationParticipant.update({ where: { conversation_id_user_id: { conversation_id: id, user_id: user.id } }, data: { last_read_at: new Date() } });
  const connection = conv?.connection;
  const role = connection?.match.lost.user_id === user.id ? "lost" : "found";
  const stage = connection?.match.lost.status;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><h1 className="font-display text-2xl font-semibold tracking-tight">Chat with {other?.user.full_name || "RNSIT member"}</h1>
        <div className="flex gap-2">
          <ActionButton size="sm" variant="ghost" promptReason="What is the problem with this conversation?" action={async (reason) => { "use server"; return reportContent("conversation", id, reason ?? ""); }}>Report</ActionButton>
          {other && <ActionButton size="sm" variant="ghost" confirmText="Block this person? They will not be able to message you." action={blockUser.bind(null, other.user.id)}>Block</ActionButton>}</div></div>
      {connection?.status === "pending" && <p className="text-sm text-muted-foreground">Connection request pending — you can chat while they decide.</p>}
      {connection && (connection.status === "declined" || connection.status === "cancelled") && <p className="text-sm text-destructive">This conversation is closed.</p>}
      {connection && stage && (
        <Card><CardHeader className="pb-2"><CardTitle className="text-base">Handover</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <p className="text-sm text-muted-foreground">Current stage: {statusLabel(stage)}</p>
            {connection.status === "accepted" && <HandoverPanel requestId={connection.id} role={role} stage={stage} />}
          </CardContent></Card>
      )}
      <Chat conversationId={id} userId={user.id} initial={msgs.map((m) => ({ id: m.id, sender_id: m.sender_id, body: m.body, created_at: m.created_at.toISOString() }))} />
      <div className="mt-4 border-t border-border p-4 text-sm text-muted-foreground">
        <Link href="/messages" className="underline">Back to inbox</Link>
      </div>
    </div>
  );
}
