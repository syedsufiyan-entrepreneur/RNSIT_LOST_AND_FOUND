import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { apiUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { analyzePhoto, aiConfigured } from "@/lib/ai";
import { readImageBytes } from "@/lib/image-storage";
import {
  advance,
  mergeAnalysis,
  newState,
  promptFor,
  quickReplies,
  sanitizeState,
  summaryText,
  START_MESSAGE,
  type AssistantState,
} from "@/lib/assistant";
import { aiEnabled, aiNormalize, aiTranslate, detectLocale } from "@/lib/assistant-ai";

export const runtime = "nodejs";
export const maxDuration = 60;

type Body = {
  state?: unknown;
  message?: unknown;
  photo?: unknown;
  reset?: unknown;
};

export async function POST(req: Request) {
  const user = await apiUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  if (!(await rateLimit(`assistant:${user.id}`, 40, 60_000))) {
    return NextResponse.json({ error: "Slow down a little and try again in a minute." }, { status: 429 });
  }

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  if (body.reset) {
    const state = newState();
    return NextResponse.json({ reply: START_MESSAGE, state, step: state.step, quickReplies: quickReplies(state) });
  }

  let state = body.state ? sanitizeState(body.state) : newState();

  // A photo is uploaded first through /api/upload; here we verify it belongs to
  // this user, then (when AI is configured) analyse it and skip the questions
  // the photo already answers.
  if (typeof body.photo === "string" && body.photo) {
    const image = await prisma.imageFile.findFirst({
      where: { id: body.photo, user_id: user.id },
      select: { id: true, mime: true, data: true, url: true },
    });
    if (!image) return NextResponse.json({ error: "That photo could not be found." }, { status: 400 });

    state = { ...state, image_path: image.id };
    const question = (s: AssistantState) =>
      s.step === "confirm" ? `${summaryText(s)}\n\n**Shall I submit this report?**` : promptFor(s);

    if (aiConfigured() && state.step !== "done" && (await rateLimit(`ai:${user.id}`, 20, 3600_000))) {
      try {
        const bytes = await readImageBytes(image);
        if (!bytes) throw new Error("image content unavailable");
        const analysis = await analyzePhoto(bytes, image.mime);
        const merged = mergeAnalysis(state, analysis);
        const notes = ["I analysed the photo and filled in the details I could. 📷"];
        if (analysis.image_quality === "poor") notes.push("The photo is a little unclear, so please double-check the suggestions.");
        if (analysis.contains_sensitive_info) notes.push("I kept any personal details out of the report.");
        return NextResponse.json({
          reply: `${notes.join(" ")}\n\n${question(merged)}`,
          state: merged,
          step: merged.step,
          quickReplies: quickReplies(merged),
        });
      } catch (error) {
        console.error("assistant photo analysis failed", error);
      }
    }

    return NextResponse.json({
      reply: `Got it — I'll attach this photo to your report. 📷\n\n${question(state)}`,
      state,
      step: state.step,
      quickReplies: quickReplies(state),
    });
  }

  const text = typeof body.message === "string" ? body.message.trim().slice(0, 1000) : "";
  if (!text) {
    return NextResponse.json({ reply: "Could you type that again?", state, step: state.step, quickReplies: quickReplies(state) });
  }

  // Optional AI layer: it only normalises the current answer and translates
  // the next question. The deterministic engine stays in charge of the flow.
  let value = text;
  let locale = detectLocale(text);
  if (aiEnabled()) {
    const normalised = await aiNormalize(state, text).catch(() => null);
    if (normalised?.value) value = normalised.value;
    if (normalised?.locale) locale = normalised.locale;
  }
  state = { ...state, locale };

  const turn = advance(state, value, new Date());
  let reply = turn.reply;

  if (locale !== "en" && aiEnabled()) {
    const translated = await aiTranslate(reply, locale).catch(() => null);
    if (translated) reply = translated;
  }

  return NextResponse.json({
    reply,
    state: turn.state,
    step: turn.state.step,
    quickReplies: quickReplies(turn.state),
    done: Boolean(turn.done),
  });
}
