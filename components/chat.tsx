"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { sendMessage } from "@/actions/reports";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { cn, formatDateTime } from "@/lib/utils";

export type Msg = { id: string; sender_id: string; body: string; created_at: string };
export function Chat({ conversationId, userId, initial }: { conversationId: string; userId: string; initial: Msg[] }) {
  const [msgs, setMsgs] = useState<Msg[]>(initial);
  const [body, setBody] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const end = useRef<HTMLDivElement>(null);
  const last = useRef<string | undefined>(initial[initial.length - 1]?.created_at);
  const delay = useRef(6000);
  async function poll(): Promise<boolean> {
    try {
      const q = new URLSearchParams({ conversationId, ...(last.current ? { after: last.current } : {}) });
      const r = await fetch(`/api/messages?${q}`, { cache: "no-store" });
      if (!r.ok) return false;
      const { messages } = (await r.json()) as { messages: Msg[] };
      if (messages.length) { last.current = messages[messages.length - 1].created_at; setMsgs((m) => [...m, ...messages.filter((x) => !m.some((y) => y.id === x.id))]); }
      return messages.length > 0;
    } catch { return false; /* offline */ }
  }
  useEffect(() => {   // poll every 6 s while messages are flowing, backing off to 20 s when quiet; never while hidden
    let t: ReturnType<typeof setTimeout> | undefined; let stopped = false;
    const schedule = () => { if (!stopped) t = setTimeout(run, delay.current); };
    const run = async () => {
      if (document.hidden) { schedule(); return; }   // no serverless invocation when the tab is in the background
      const got = await poll();
      delay.current = got ? 6000 : Math.min(20000, Math.round(delay.current * 1.5));
      schedule();
    };
    const onVisibility = () => {
      if (document.hidden) return;
      clearTimeout(t); delay.current = 6000; void run();   // refresh immediately when the user returns
    };
    document.addEventListener("visibilitychange", onVisibility);
    schedule();
    return () => { stopped = true; clearTimeout(t); document.removeEventListener("visibilitychange", onVisibility); };
  }, [conversationId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [msgs]);
  return (
    <div className="flex h-[60vh] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-card">
      <div className="flex-1 space-y-2 overflow-y-auto p-4" aria-live="polite">
        {msgs.length === 0 && <p className="text-sm text-muted-foreground">Say hello and agree on a safe, public place to verify and hand over the item. Do not share OTPs, passwords or ID numbers.</p>}
        {msgs.map((m) => <div key={m.id} className={cn("max-w-[80%] animate-rise rounded-2xl px-3.5 py-2 text-sm", m.sender_id === userId ? "ml-auto rounded-br-md bg-[image:var(--gradient)] text-white" : "rounded-bl-md border border-border bg-surface2 text-foreground")}><p className="whitespace-pre-wrap break-words">{m.body}</p><p className="mt-1 text-[10px] opacity-70">{formatDateTime(m.created_at)}</p></div>)}
        <div ref={end} />
      </div>
      <form className="flex gap-2 border-t border-border p-3" onSubmit={(e) => { e.preventDefault(); const text = body.trim(); if (!text) return;
        start(async () => { const r = await sendMessage({ conversation_id: conversationId, body: text }); if (r.error) setError(r.error); else { setError(undefined); setBody(""); delay.current = 6000; await poll(); } }); }}>
        <Input value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} placeholder="Write a message" aria-label="Message" />
        <Button type="submit" disabled={pending}>Send</Button>
      </form>
      {error && <p role="alert" className="px-3 pb-2 text-xs text-destructive">{error}</p>}
    </div>
  );
}
