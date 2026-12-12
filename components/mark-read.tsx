"use client";
import { useTransition } from "react";
import { markRead } from "@/actions/reports";
import { Button } from "@/components/ui/button";
export function MarkAllRead() {
  const [p, start] = useTransition();
  return <Button variant="outline" size="sm" disabled={p} onClick={() => start(async () => { await markRead(); })}>Mark all as read</Button>;
}
