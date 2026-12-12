// Server-only helpers for the optional AI layer of the FindIt Assistant.
// Without a configured key the assistant still works fully offline through the
// deterministic engine in lib/assistant.ts.

import {
  ASSISTANT_CATEGORIES,
  type AssistantLocale,
  type AssistantState,
  promptFor,
  istParts,
} from "./assistant";
import { CAMPUS_LOCATIONS } from "./constants";

type AiConfig = { url: string; key: string; model: string };

function baseUrl(value: string): string {
  const clean = value.replace(/\/+$/, "");
  if (clean.endsWith("/chat/completions")) return clean;
  return `${clean}/chat/completions`;
}

export function aiConfig(): AiConfig | null {
  // Prefer a dedicated assistant endpoint, then reuse the app-wide AI key used
  // by the photo auto-fill feature (/api/ai/analyze), then Neon AI Gateway.
  const key = process.env.ASSISTANT_AI_API_KEY || process.env.AI_API_KEY || process.env.OPENAI_API_KEY;
  const base = process.env.ASSISTANT_AI_BASE_URL || process.env.AI_BASE_URL || process.env.OPENAI_BASE_URL || "https://api.openai.com/v1";
  const model = process.env.ASSISTANT_AI_MODEL || process.env.AI_MODEL || "gpt-4o-mini";
  if (key) return { url: baseUrl(base), key, model };

  const neonHost = process.env.NEON_AI_GATEWAY_BASE_URL;
  const neonToken = process.env.NEON_AI_GATEWAY_TOKEN;
  if (neonHost && neonToken) {
    return {
      url: baseUrl(`${neonHost.replace(/\/+$/, "")}/v1`),
      key: neonToken,
      model: process.env.ASSISTANT_AI_MODEL || process.env.AI_MODEL || "gemini-3-flash",
    };
  }
  return null;
}

export const aiEnabled = () => aiConfig() !== null;

export function detectLocale(text: string): AssistantLocale {
  if (/[\u0900-\u097F]/.test(text)) return "hi";
  if (/[\u0C80-\u0CFF]/.test(text)) return "kn";
  return "en";
}

async function chat(config: AiConfig, system: string, user: string): Promise<string | null> {
  try {
    const response = await fetch(config.url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: config.model,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
      signal: AbortSignal.timeout(9000),
    });
    if (!response.ok) {
      console.error("assistant AI request failed", response.status);
      return null;
    }
    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: unknown } }>;
    };
    const content = data.choices?.[0]?.message?.content;
    return typeof content === "string" ? content : null;
  } catch (error) {
    console.error("assistant AI unavailable", error);
    return null;
  }
}

function parseJson<T>(value: string | null): T | null {
  if (!value) return null;
  const cleaned = value.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    return null;
  }
}

const ALLOWED: Partial<Record<AssistantState["step"], string[]>> = {
  report_type: ["lost", "found"],
  category: ASSISTANT_CATEGORIES.map((c) => c.label),
  contact_preference: ["in-app chat", "college email"],
  location: [...CAMPUS_LOCATIONS, "Block A", "Block B", "Block C", "Block D"],
};

/**
 * Normalises one answer for the current step. Returns a plain string in the
 * same shape the deterministic parser expects, plus the detected language.
 */
export async function aiNormalize(
  state: AssistantState,
  text: string,
): Promise<{ value?: string; locale?: AssistantLocale } | null> {
  const config = aiConfig();
  if (!config) return null;

  const now = istParts();
  const current = `${now.y}-${String(now.m).padStart(2, "0")}-${String(now.d).padStart(2, "0")} ${String(now.h).padStart(2, "0")}:${String(now.min).padStart(2, "0")}`;
  const rules = ALLOWED[state.step]
    ? `- For this step the value must be exactly one of: ${ALLOWED[state.step]!.join(", ")}.`
    : state.step === "date_time"
      ? `- Convert the answer to India time in the exact form "YYYY-MM-DD HH:MM". Current India time: ${current}.`
      : "- Keep the user's own wording, trimmed. Do not invent details.";

  const system = [
    "You normalise one answer for the RNSIT Lost & Found assistant.",
    "Return strict JSON only, with this shape:",
    '{"value":"<normalised answer for this step or empty string>","locale":"en|hi|kn"}',
    `Current step: ${state.step}.`,
    `The student was asked: ${promptFor(state)}`,
    rules,
    "- Never return Aadhaar, bank, card, phone or roll numbers longer than 9 digits.",
    "- Use the student's language for locale: en = English, hi = Hindi, kn = Kannada.",
    "- If the answer is unrelated to the question, return an empty value.",
  ].join("\n");

  const raw = await chat(config, system, text.slice(0, 1000));
  const parsed = parseJson<{ value?: unknown; locale?: unknown }>(raw);
  if (!parsed) return null;
  const value = typeof parsed.value === "string" ? parsed.value.trim().slice(0, 300) : "";
  const locale = parsed.locale === "hi" || parsed.locale === "kn" ? parsed.locale : parsed.locale === "en" ? "en" : undefined;
  return { value: value || undefined, locale };
}

const LANGUAGE: Record<Exclude<AssistantLocale, "en">, string> = {
  hi: "Hindi",
  kn: "Kannada",
};

/** Translates one short assistant message. Falls back silently to English. */
export async function aiTranslate(text: string, locale: AssistantLocale): Promise<string | null> {
  if (locale === "en") return text;
  const config = aiConfig();
  if (!config) return null;
  const system = [
    `Translate the assistant message into ${LANGUAGE[locale]}.`,
    "Keep it friendly, 1-2 sentences where possible, and keep at most one emoji.",
    "Preserve numbers, dates, category names, the words LOSE and FIND, and the final yes/no question.",
    "Return only the translated message, with no notes.",
  ].join("\n");
  return chat(config, system, text.slice(0, 1200));
}
