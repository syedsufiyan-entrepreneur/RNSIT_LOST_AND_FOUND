import { CATEGORY_VALUES } from "@/lib/constants";

/**
 * Pure helpers for the AI photo-analysis feature. Kept free of network/database code so
 * they can be unit-tested and safely imported by client components (types only).
 */

/** Item categories the vision model is asked to choose from. */
export const AI_CATEGORIES = [
  "ID card", "wallet", "phone", "laptop", "bag", "bottle", "keys", "books", "stationery",
  "electronics", "earphones", "watch", "clothing", "jewellery", "umbrella", "other",
] as const;

export type AnalysisCondition = "new" | "good" | "worn" | "damaged";

export type Analysis = {
  item_name: string;
  /** Category mapped to this app's CATEGORIES list. */
  category: string;
  /** The raw category label returned by the model (generic list above). */
  ai_category: string;
  primary_color: string;
  secondary_colors: string[];
  brand: string | null;
  material: string | null;
  description: string;
  distinguishing_features: string[];
  other_items: string[];
  condition: AnalysisCondition;
  contains_sensitive_info: boolean;
  sensitive_elements: string[];
  image_quality: "good" | "poor";
  confidence: { category: number; color: number; brand: number };
  notes: string;
};

const APP_CATEGORIES = new Set<string>(CATEGORY_VALUES);

const CATEGORY_MAP: Record<string, string> = {
  // generic list from the prompt
  "id card": "identity_cards", "identity card": "identity_cards", "college id": "identity_cards", "id-card": "identity_cards",
  "wallet": "wallets", "purse": "wallets", "phone": "phones", "mobile": "phones", "smartphone": "phones",
  "laptop": "electronics", "tablet": "electronics", "bag": "bags", "backpack": "bags", "bottle": "other", "flask": "other",
  "keys": "keys", "key": "keys", "books": "books", "book": "books", "notebook": "books", "stationery": "other", "pen": "other",
  "electronics": "electronics", "earphones": "electronics", "earbuds": "electronics", "headphones": "electronics",
  "watch": "watches", "clothing": "clothing", "jacket": "clothing", "jewellery": "accessories", "jewelry": "accessories",
  "umbrella": "other", "charger": "chargers", "documents": "documents", "document": "documents", "accessories": "accessories",
  "other": "other",
};

/** Maps the model's category label (or an app category) to a valid app category. */
export function mapCategory(raw: string): string {
  const key = raw.trim().toLowerCase().replace(/\s+/g, " ");
  if (!key) return "other";
  if (APP_CATEGORIES.has(key)) return key;
  return CATEGORY_MAP[key] ?? "other";
}

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const PHONE_RE = /\+?\d[\d\s().-]{6,}\d/g;
// Long tokens that contain a digit: roll numbers, card numbers, serial numbers, QR payloads.
const ID_RE = /\b(?=[A-Za-z0-9-]{6,}\b)(?=[A-Za-z0-9-]*\d)[A-Za-z0-9-]{6,}\b/g;

/** Blanks out e-mail addresses, phone numbers and long ID-like tokens. */
export function redactSensitive(text: string): { text: string; redacted: boolean } {
  let redacted = false;
  const mark = () => { redacted = true; return "[redacted]"; };
  const out = text.replace(EMAIL_RE, mark).replace(PHONE_RE, mark).replace(ID_RE, mark);
  return { text: out, redacted };
}

export function limitWords(text: string, max: number): string {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length <= max) return words.join(" ");
  return words.slice(0, max).join(" ") + "…";
}

const str = (v: unknown, max: number): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const list = (v: unknown, maxItems: number, maxLen: number): string[] => {
  const items = Array.isArray(v) ? v : typeof v === "string" ? v.split(/[,;]/) : [];
  return items.filter((x): x is string => typeof x === "string").map((x) => str(x, maxLen)).filter(Boolean).slice(0, maxItems);
};
const clamp01 = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const notPlaceholder = (x: string) => !/^(none|no|nothing|null|undefined|n\/a)$/i.test(x);

/**
 * Turns untrusted model output into the stable shape the UI consumes.
 * - maps the category to the app's list
 * - caps description at 20 words
 * - removes e-mail / phone / ID-like strings from every free-text field
 * - never returns `id_card_text` (ID contents must not reach the browser)
 */
export function normalizeAnalysis(raw: unknown): Analysis & { redacted: boolean } {
  const o = obj(raw);
  const conf = obj(o.confidence);
  const aiCategory = str(o.category, 40).toLowerCase();
  const mappedCategory = mapCategory(aiCategory);

  let redacted = false;
  const clean = (v: unknown, max: number): string => {
    const r = redactSensitive(str(v, max));
    if (r.redacted) redacted = true;
    return r.text;
  };
  const cleanList = (v: unknown, maxItems: number, maxLen: number): string[] => {
    const items = list(v, maxItems, maxLen);
    return items.map((x) => {
      const r = redactSensitive(x);
      if (r.redacted) redacted = true;
      return r.text;
    }).filter(notPlaceholder);
  };

  const conditionRaw = str(o.condition, 20).toLowerCase();
  const condition: AnalysisCondition = ["new", "good", "worn", "damaged"].includes(conditionRaw)
    ? (conditionRaw as AnalysisCondition)
    : "good";

  const sensitiveElements = cleanList(o.sensitive_elements, 6, 60);
  const explicitlySensitive = o.contains_sensitive_info === true;
  // A college ID card always counts as sensitive, even if the model forgot to flag it.
  const containsSensitiveInfo = explicitlySensitive || mappedCategory === "identity_cards" || sensitiveElements.length > 0;
  if (containsSensitiveInfo && sensitiveElements.length === 0) sensitiveElements.push("identity document");

  return {
    item_name: clean(o.item_name, 120),
    category: mappedCategory,
    ai_category: aiCategory,
    primary_color: clean(o.primary_color, 40),
    secondary_colors: cleanList(o.secondary_colors, 5, 30),
    brand: clean(o.brand, 80) || null,
    material: clean(o.material, 60) || null,
    description: limitWords(clean(o.description, 400), 20),
    distinguishing_features: cleanList(o.distinguishing_features, 8, 100),
    other_items: cleanList(o.other_items, 6, 60),
    condition,
    contains_sensitive_info: containsSensitiveInfo,
    sensitive_elements: sensitiveElements,
    image_quality: str(o.image_quality, 10).toLowerCase() === "poor" ? "poor" : "good",
    confidence: {
      category: clamp01(conf.category),
      color: clamp01(conf.color),
      brand: clamp01(conf.brand),
    },
    notes: clean(o.notes, 400),
    redacted,
  };
}
