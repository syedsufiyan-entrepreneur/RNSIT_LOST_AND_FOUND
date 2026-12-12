import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Empty } from "@/components/status";
import { StaggerList } from "@/components/motion";
import { Card } from "@/components/ui/card";

export default async function Messages() {
  const user = await requireUser();
  // Fetch all conversation participants for this user
  const participants = await prisma.conversationParticipant.findMany({ where: { user_id: user.id }, include: { conversation: { include: { participants: true } } } });

  // Build unique conversation IDs with participant info
  const conversationMap = new Map<string, { userId: string | null; lastMessage: any; isClaimRequest: boolean }>();
  participants.forEach((p) => {
    const convId = p.conversation_id;
    if (!conversationMap.has(convId)) {
      const other = p.conversation?.participants?.find((pt) => pt.user_id !== user.id);
      conversationMap.set(convId, { userId: other ? other.user_id : null, lastMessage: null, isClaimRequest: false });
    }
  });

  // Fetch latest message for each conversation
  for (const convId of Array.from(conversationMap.keys())) {
    const latest = await prisma.message.findFirst({ where: { conversation_id: convId }, orderBy: { created_at: "desc" } });
    if (latest) {
      const info = conversationMap.get(convId)!;
      conversationMap.set(convId, {
        ...info,
        lastMessage: latest,
        isClaimRequest: info.isClaimRequest || latest.body.includes("Claim request for"),
      });
    }
  }

  // Build conversation rows
  const rows = Array.from(conversationMap.entries()).map(([convId, info]) => ({
    id: convId,
    name: info.userId ? `User ${info.userId.slice(0, 8)}` : "Conversation",
    conversationId: convId,
    last: info.lastMessage?.body || "No messages yet",
    isClaimRequest: info.isClaimRequest,
  }));

  // Sort: claim requests first, then by latest activity (newest first)
  rows.sort((a, b) => {
    const claimA = a.isClaimRequest ? 2 : 1;
    const claimB = b.isClaimRequest ? 2 : 1;
    if (claimA !== claimB) return claimA - claimB;
    return b.last?.localeCompare(a.last) || 1;
  });

  return (
    <div className="space-y-4">
      <div>
        <p className="eyebrow text-accent">Inbox</p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">Messages</h1>
      </div>
      {rows.length === 0 ? (
        <Empty art="messages" title="No conversations yet" hint="Click Message owner on report to start claim request." />
      ) : (
        <StaggerList className="space-y-2">
          {rows.map((r) => (
            <Link key={r.id} href={`/messages/${r.conversationId}`}>
              <Card className="flex items-center justify-between p-4 transition-colors hover:border-accent/40 hover:bg-muted/60">
                <div className="flex items-center gap-3">
                  {r.isClaimRequest && (
                    <span className="text-xs font-medium bg-yellow-100 text-yellow-800 px-2 py-0.5 rounded">
                      Claim request
                    </span>
                  )}
                  <div>
                    <p className="font-medium">{r.name}</p>
                    <p className="line-clamp-1 text-sm text-muted-foreground">{r.last || "No messages yet"}</p>
                  </div>
                </div>
                {r.isClaimRequest ? (
                  <span className="text-xs font-medium bg-blue-100 text-blue-800 px-2 py-0.5 rounded">
                    Request sent
                  </span>
                ) : null}
              </Card>
            </Link>
          ))}
        </StaggerList>
      )}
    </div>
  );
}