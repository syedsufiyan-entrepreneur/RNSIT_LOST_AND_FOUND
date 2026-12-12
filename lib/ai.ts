import { normalizeAnalysis, type Analysis } from "@/lib/ai-analysis";

/**
 * Server-only vision call used by /api/ai/analyze. It talks to any OpenAI-compatible
 * Chat Completions endpoint (OpenAI, Gemini's OpenAI endpoint, OpenRouter, etc.).
 *
 * Configuration (.env):
 *   GEMINI_API_KEY   required to enable the feature
 *   AI_BASE_URL      default https://generativelanguage.googleapis.com/v1beta/openai
 *   AI_MODEL         default gemini-3.5-flash-lite (free-tier Flash that supports images)
 */

/** Gemini's OpenAI-compatible chat endpoint: /v1beta/openai/chat/completions?key=KEY */
const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/openai";

type Provider = { key: string; base: string; model: string };

/**
 * Resolves the vision provider from the environment.
 * Priority: GEMINI_API_KEY (Gemini OpenAI-compatible) > AI_API_KEY / OPENAI_API_KEY (legacy fallback).
 */
function provider(): Provider {
  const geminiKey = process.env.GEMINI_API_KEY ?? "";
  if (geminiKey) {
    return {
      key: geminiKey,
      base: (process.env.AI_BASE_URL ?? GEMINI_API_BASE).replace(/\/+$/, ""),
      model: process.env.AI_MODEL ?? "gemini-3.5-flash-lite",
    };
  }
  // Legacy fallback: OpenAI-compatible (OpenAI, etc.)
  const key = process.env.AI_API_KEY ?? process.env.OPENAI_API_KEY ?? "";
  if (key) {
    return {
      key,
      base: (process.env.AI_BASE_URL ?? "https://api.openai.com/v1").replace(/\/+$/, ""),
      model: process.env.AI_MODEL ?? "gpt-4o-mini",
    };
  }
  return { key: "", base: "", model: "" };
}

export const aiConfigured = () => provider().key.length > 0;

const SYSTEM_PROMPT = `You are an item-recognition assistant for a college lost-and-found system.
Analyze the uploaded photo and extract structured details about the main item.

RULES
1. Describe only what is clearly visible. Do NOT guess brand, model, or text that is unreadable. Use null instead.
2. If the photo has multiple items, focus on the most prominent one and list the others in "other_items".
3. Choose "category" ONLY from this list:
   [ID card, wallet, phone, laptop, bag, bottle, keys, books, stationery, electronics, earphones, watch, clothing, jewellery, umbrella, other]
4. Write "description" as one short sentence (max 20 words) mentioning distinguishing features: stickers, scratches, keychains, patterns, zippers, damage.
5. Give "confidence" from 0 to 1 for each of category, color, and brand.
6. SENSITIVE DATA: If the photo shows an ID card, bank card, phone number, signature, QR/barcode, or a face, set "contains_sensitive_info" to true and list what you see in "sensitive_elements". Do NOT write the actual numbers, names, or text from those elements into any field except "id_card_text" (for college ID cards only).
7. If the image is blurry, dark, or has no identifiable item, set "image_quality" to "poor" and explain in "notes".
8. Output ONLY valid JSON. No extra text, no markdown.

OUTPUT FORMAT
{
  "item_name": "",
  "category": "",
  "primary_color": "",
  "secondary_colors": [],
  "brand": null,
  "material": null,
  "description": "",
  "distinguishing_features": [],
  "other_items": [],
  "condition": "new | good | worn | damaged",
  "contains_sensitive_info": false,
  "sensitive_elements": [],
  "id_card_text": { "name": null, "roll_number": null, "department": null },
  "image_quality": "good | poor",
  "confidence": { "category": 0.0, "color": 0.0, "brand": 0.0 },
  "notes": ""
}`;

function parseContent(json: unknown): unknown {
  const choice = (json as { choices?: { message?: { content?: unknown } }[] } | null)?.choices?.[0];
  let content = choice?.message?.content;
  if (Array.isArray(content))
    content = content.map((p) => (typeof p === "string" ? p : (p as { text?: string })?.text ?? "")).join("");
  if (typeof content !== "string" || !content.trim()) throw new Error("The photo analysis returned no result. Please try again.");
  const clean = content.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const start = clean.indexOf("{");
  const end = clean.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("The photo analysis returned an unexpected result. Please try again.");
  try {
    return JSON.parse(clean.slice(start, end + 1));
  } catch {
    throw new Error("The photo analysis returned unreadable JSON. Please try again.");
  }
}

/**
 * Calls the Gemini (or legacy OpenAI-compatible) vision endpoint and returns normalized analysis.
 *
 * Errors handled:
 *   - 429 / 503  -> "AI analysis is busy, try again in a minute"  (rate limit / overloaded)
 *   - 401 / 403  -> "Invalid or missing API key"               (authentication)
 *   - 404        -> "AI model is unavailable"                  (deprecated / wrong model)
 *   - 400        -> unsupported image, unless the body says the key is bad
 *   - other      -> generic busy message
 */
export async function analyzePhoto(bytes: Buffer, mime: string): Promise<Analysis & { redacted: boolean }> {
  const cfg = provider();
  if (!cfg.key) throw new Error("AI photo analysis is not configured on this server.");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 40_000);
  try {
    // OpenAI-compatible endpoints (including Gemini's) expect the key as a Bearer token.
    const apiKey = cfg.key;
    const base = cfg.base;
    const model = cfg.model;
    const url = `${base}/chat/completions`;

    const body = {
      model,
      temperature: 0,
      max_tokens: 800,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: "Analyze the main item in this photo and return the JSON object described in the instructions. Do not write any ID numbers, names or other personal data into the fields.",
            },
            {
              type: "image_url",
              image_url: { url: `data:${mime};base64,${bytes.toString("base64")}` },
            },
          ],
        },
      ],
    };

    const res = await fetch(url, {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      console.error("Gemini photo analysis provider error", res.status, detail.slice(0, 500));
      const lower = detail.toLowerCase();
      let msg = "The photo analysis service is busy. Please try again in a moment.";
      if (res.status === 429 || res.status === 503) {
        msg = "AI analysis is busy, try again in a minute";
      } else if (res.status === 401 || res.status === 403 || lower.includes("authorization") || lower.includes("api key")) {
        msg = "Invalid or missing API key";
      } else if (res.status === 404) {
        msg = "AI model is unavailable. Please update the AI_MODEL setting.";
      } else if (res.status === 400) {
        msg = lower.includes("image") || lower.includes("mime") || lower.includes("media") || lower.includes("size")
          ? "Unsupported image type or size"
          : "The photo analysis service rejected the request. Please try again.";
      }
      throw new Error(msg);
    }

    const data = await res.json();
    const parsed = parseContent(data);
    return normalizeAnalysis(parsed);
  } catch (e) {
    if (e instanceof Error) {
      const msg = e.message;
      if (
        msg === "AI photo analysis is not configured on this server." ||
        msg.startsWith("Invalid or missing") ||
        msg.startsWith("Unsupported") ||
        msg.startsWith("AI analysis is busy")
      ) {
        throw e; // re-throw our formatted errors
      }
    }
    if (e instanceof Error && e.name === "AbortError") throw new Error("The photo analysis took too long. Please try again with a smaller photo.");
    console.error("Gemini photo analysis failed", e);
    throw new Error("The photo analysis service is unavailable. Please try again later.");
  } finally {
    clearTimeout(timer);
  }
}
