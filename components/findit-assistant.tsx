"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bot, ImagePlus, Loader2, RotateCcw, Send } from "lucide-react";
import { createReport } from "@/actions/reports";
import { compressImage } from "@/lib/image";
import {
  finalReportJson,
  newState,
  quickReplies,
  START_MESSAGE,
  toReportInput,
  type AssistantState,
} from "@/lib/assistant";
import { IMAGE_TYPES } from "@/lib/validation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { cn } from "@/lib/utils";

type Bubble = {
  id: string;
  role: "assistant" | "user";
  text: string;
  json?: string;
  reportId?: string;
};

const uid = () => Math.random().toString(36).slice(2);
const startBubbles = (): Bubble[] => [{ id: uid(), role: "assistant", text: START_MESSAGE }];

function Inline({ line }: { line: string }) {
  return (
    <>
      {line.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
        part.startsWith("**") && part.endsWith("**") ? (
          <strong key={i}>{part.slice(2, -2)}</strong>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}

function MessageText({ text }: { text: string }) {
  return (
    <div className="space-y-1">
      {text.split("\n").map((line, i) =>
        line ? (
          <p key={i} className="whitespace-pre-wrap break-words">
            <Inline line={line} />
          </p>
        ) : (
          <div key={i} className="h-1" />
        ),
      )}
    </div>
  );
}

export function FindItAssistant() {
  const [bubbles, setBubbles] = useState<Bubble[]>(startBubbles);
  const [state, setState] = useState<AssistantState | null>(null);
  const [quick, setQuick] = useState<string[]>(quickReplies(newState()));
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const [finished, setFinished] = useState(false);
  const [failedState, setFailedState] = useState<AssistantState | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [bubbles, pending]);

  const push = (bubble: Omit<Bubble, "id">) => setBubbles((current) => [...current, { ...bubble, id: uid() }]);

  async function submit(reportState: AssistantState) {
    setFailedState(null);
    const result = await createReport(toReportInput(reportState));
    if (result.error) {
      setFailedState(reportState);
      push({ role: "assistant", text: `I couldn't submit the report: ${result.error}` });
      return;
    }
    const json = JSON.stringify(finalReportJson(reportState), null, 2);
    push({ role: "assistant", text: json, json, reportId: result.id });
    setFinished(true);
  }

  async function send(text: string) {
    const message = text.trim();
    if (!message || pending || finished) return;
    setError(undefined);
    setInput("");
    push({ role: "user", text: message });
    setPending(true);
    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state, message }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error ?? "The assistant is unavailable right now.");
      setState(data.state);
      setQuick(data.quickReplies ?? []);
      push({ role: "assistant", text: data.reply });
      if (data.done && data.state) await submit(data.state);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setPending(false);
    }
  }

  async function onPhoto(file: File | undefined) {
    if (!file || pending || finished) return;
    setError(undefined);
    if (!IMAGE_TYPES.includes(file.type)) {
      setError("Use a JPG, PNG or WebP image.");
      return;
    }
    setPending(true);
    try {
      const small = await compressImage(file);
      const form = new FormData();
      form.append("file", small);
      const upload = await fetch("/api/upload", { method: "POST", body: form });
      const uploaded = await upload.json().catch(() => ({}));
      if (!upload.ok) throw new Error(uploaded.error ?? "The photo could not be uploaded.");
      push({ role: "user", text: "📷 Photo attached" });
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state, photo: uploaded.id }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error ?? "The assistant is unavailable right now.");
      setState(data.state);
      setQuick(data.quickReplies ?? []);
      push({ role: "assistant", text: data.reply });
    } catch (e) {
      setError(e instanceof Error ? e.message : "The photo could not be processed.");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
      setPending(false);
    }
  }

  async function restart() {
    if (pending) return;
    setPending(true);
    setError(undefined);
    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reset: true }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error ?? "Could not start over.");
      setBubbles(startBubbles());
      setState(data.state);
      setQuick(data.quickReplies ?? []);
      setFinished(false);
      setFailedState(null);
      setInput("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start over.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex h-[68vh] min-h-[440px] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-card">
      <div className="flex items-center gap-3 border-b border-border px-4 py-3">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-[image:var(--gradient)] text-white shadow-[0_10px_24px_-12px_rgba(37,117,252,0.8)]">
          <Bot className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold">FindIt Assistant</p>
          <p className="text-xs text-muted-foreground">Files lost &amp; found reports · never shares your private details</p>
        </div>
        <Button type="button" variant="ghost" size="sm" className="ml-auto" onClick={restart} disabled={pending}>
          <RotateCcw className="h-4 w-4" aria-hidden /> Start over
        </Button>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto p-4" aria-live="polite" aria-busy={pending}>
        {bubbles.map((bubble) => (
          <div
            key={bubble.id}
            className={cn(
              "max-w-[88%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed",
              bubble.role === "user" ? "ml-auto rounded-br-md bg-[image:var(--gradient)] text-white" : "rounded-bl-md border border-border bg-surface2 text-foreground",
            )}
          >
            {bubble.json ? (
              <pre className="overflow-x-auto whitespace-pre-wrap break-words font-mono text-xs leading-relaxed">{bubble.json}</pre>
            ) : (
              <MessageText text={bubble.text} />
            )}
            {bubble.reportId && (
              <Link
                href={`/reports/${bubble.reportId}`}
                className="mt-2 inline-flex text-xs font-semibold underline underline-offset-4"
              >
                Open your report →
              </Link>
            )}
          </div>
        ))}
        {pending && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> Assistant is typing…
          </div>
        )}
        <div ref={end} />
      </div>

      {failedState && (
        <div className="border-t border-border px-3 py-2">
          <Button type="button" size="sm" variant="outline" onClick={() => submit(failedState)} disabled={pending}>
            Retry submit
          </Button>
        </div>
      )}

      {!finished && quick.length > 0 && (
        <div className="flex flex-wrap gap-2 border-t border-border px-3 pt-3">
          {quick.map((reply) => (
            <Button key={reply} type="button" size="sm" variant="outline" onClick={() => send(reply)} disabled={pending}>
              {reply}
            </Button>
          ))}
        </div>
      )}

      {error && (
        <p role="alert" className="px-3 pt-2 text-xs text-destructive">
          {error}
        </p>
      )}

      <form
        className="flex gap-2 p-3"
        onSubmit={(event) => {
          event.preventDefault();
          void send(input);
        }}
      >
        <input
          ref={fileRef}
          type="file"
          accept={IMAGE_TYPES.join(",")}
          className="sr-only"
          aria-label="Attach a photo"
          onChange={(event) => void onPhoto(event.target.files?.[0])}
        />
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-10 w-10 shrink-0"
          aria-label="Attach a photo"
          disabled={pending || finished}
          onClick={() => fileRef.current?.click()}
        >
          <ImagePlus className="h-4 w-4" aria-hidden />
        </Button>
        <Input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          maxLength={1000}
          placeholder={finished ? "Report submitted — start over to file another" : "Type your answer…"}
          aria-label="Your answer"
          disabled={pending || finished}
        />
        <Button type="submit" disabled={pending || finished || !input.trim()} aria-label="Send">
          <Send className="h-4 w-4" aria-hidden />
          <span className="sr-only">Send</span>
        </Button>
      </form>
    </div>
  );
}
