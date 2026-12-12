// Shared, dependency-free conversation engine for the FindIt Assistant.
// It is imported by both the browser component and the server route, so keep
// it pure: no database, no process.env, no network.

export type AssistantReportType = "lost" | "found";
export type AssistantContact = "in-app chat" | "college email";
export type AssistantLocale = "en" | "hi" | "kn";

export type AssistantStep =
  | "report_type"
  | "item_name"
  | "category"
  | "color"
  | "brand"
  | "description"
  | "location"
  | "date_time"
  | "holding_location"
  | "contact_preference"
  | "confirm"
  | "done";

export type AssistantState = {
  step: AssistantStep;
  report_type?: AssistantReportType;
  item_name?: string;
  /** Friendly label shown to the student, e.g. "ID card". */
  category?: string;
  /** Value stored by the app, e.g. "identity_cards". */
  category_value?: string;
  color?: string;
  brand?: string;
  description?: string;
  /** Name/roll number from an ID card — private, never shown in the public description. */
  id_details?: string;
  location?: string;
  /** "YYYY-MM-DD HH:MM" in India time. */
  date_time?: string;
  holding_location?: string;
  contact_preference?: AssistantContact;
  image_path?: string;
  locale?: AssistantLocale;
  location_followups?: number;
  /** Steps the student has already answered, including intentionally skipped optional ones. */
  asked?: AssistantStep[];
};

export type AssistantTurn = {
  state: AssistantState;
  reply: string;
  done?: boolean;
};

type AssistantCategory = { label: string; value: string; keywords: string[] };

/** The requested assistant categories, mapped onto this app's category values. */
export const ASSISTANT_CATEGORIES: AssistantCategory[] = [
  { label: "ID card", value: "identity_cards", keywords: ["id card", "id", "identity card", "identity", "college id", "badge", "आईडी", "ಐಡಿ", "ಪ್ರಮಾಣಪತ್ರ"] },
  { label: "Wallet", value: "wallets", keywords: ["wallet", "purse", "batwa", "बटुआ", "पर्स", "ಪರ್ಸ್", "ವಾಲೆಟ್"] },
  { label: "Phone", value: "phones", keywords: ["phone", "mobile", "cellphone", "cell", "smartphone", "फोन", "ಮೊಬೈಲ್"] },
  { label: "Laptop", value: "electronics", keywords: ["laptop", "macbook", "notebook computer", "लैपटॉप", "ಲ್ಯಾಪ್ಟಾಪ್"] },
  { label: "Bag", value: "bags", keywords: ["bag", "backpack", "rucksack", "handbag", "बैग", "बस्ता", "ಬ್ಯಾಗ್", "ಚೀಲ"] },
  { label: "Bottle", value: "other", keywords: ["bottle", "flask", "sipper", "बोतल", "ಬಾಟಲಿ"] },
  { label: "Keys", value: "keys", keywords: ["key", "keys", "keychain", "चाबी", "ಕೀ", "ಕೀಲಿಕೈ"] },
  { label: "Books", value: "books", keywords: ["book", "books", "textbook", "notebook", "किताब", "पुस्तक", "ಪುಸ್ತಕ"] },
  { label: "Stationery", value: "other", keywords: ["stationery", "pen", "pencil", "geometry box", "eraser", "कलम", "पेंसिल", "ಪೆನ್", "ಪೆನ್ಸಿಲ್"] },
  { label: "Electronics", value: "electronics", keywords: ["electronics", "earphone", "earphones", "headphone", "headphones", "earbuds", "charger", "watch", "smartwatch", "tablet", "calculator", "speaker", "camera", "ಚಾರ್ಜರ್", "ईयरफ़ोन", "ಚಾರ್ಜರ್"] },
  { label: "Clothing", value: "clothing", keywords: ["clothing", "jacket", "hoodie", "shirt", "tshirt", "t-shirt", "sweater", "shoes", "cap", "uniform", "कपड़े", "जैकेट", "ಬಟ್ಟೆ", "ಜಾಕೆಟ್"] },
  { label: "Other", value: "other", keywords: ["other", "misc", "अन्य", "ಇತರೆ"] },
];

const FIELD_ORDER: AssistantStep[] = [
  "report_type", "item_name", "category", "color", "brand",
  "description", "location", "date_time", "holding_location", "contact_preference",
];

export const START_MESSAGE =
  "Hi! 👋 I'm the FindIt Assistant for RNSIT Lost & Found.\n\n**Did you LOSE something or FIND something?**";

export function newState(): AssistantState {
  return { step: "report_type", locale: "en" };
}

// ---------- small helpers ----------
const pad = (n: number) => String(n).padStart(2, "0");
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function hasKeyword(text: string, keyword: string): boolean {
  const k = keyword.toLowerCase();
  if (/^[a-z0-9 ]+$/.test(k)) {
    return new RegExp(`(^|[^a-z0-9])${escapeRe(k)}([^a-z0-9]|$)`).test(text);
  }
  return text.includes(k);
}

/** Removes long digit runs so ID/Aadhaar/bank/phone numbers are never stored. */
export function redactSensitive(value: string): string {
  return value
    .replace(/\b\d{10,}\b/g, "[redacted]")
    .replace(/\b\d{4}\s?\d{4}\s?\d{4}\b/g, "[redacted]");
}

function safeText(value: string, max: number): string {
  return redactSensitive(value.replace(/\s+/g, " ").trim()).slice(0, max);
}

function isSkip(text: string): boolean {
  return /^(skip|none|null|nil|unknown|no|nope|na|n\/a|not sure|don'?t know|dont know|no idea|idk|पता नहीं|ಗೊತ್ತಿಲ್ಲ)[.!]?$/i.test(text.trim());
}

// ---------- date & time (India time) ----------
type DateParts = { y: number; m: number; d: number; h: number; min: number };

export function istParts(now: Date = new Date()): DateParts {
  const f = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });
  const p: Record<string, string> = {};
  for (const part of f.formatToParts(now)) if (part.type !== "literal") p[part.type] = part.value;
  return { y: Number(p.year), m: Number(p.month), d: Number(p.day), h: Number(p.hour), min: Number(p.minute) };
}

export function todayIST(now: Date = new Date()): string {
  const p = istParts(now);
  return `${p.y}-${pad(p.m)}-${pad(p.d)}`;
}

function addDays(y: number, m: number, d: number, delta: number) {
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
}

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

/**
 * Converts everyday phrases ("yesterday evening", "5 pm", "last Monday",
 * "2026-05-12 18:30") into "YYYY-MM-DD HH:MM" in India time.
 * Returns null when there is not enough to work with.
 */
export function parseDateTime(input: string, now: Date = new Date()): string | null {
  const text = input.toLowerCase().trim();
  if (!text) return null;
  const base = istParts(now);
  let { y, m, d } = base;
  let h = 12;
  let min = 0;
  let hasDate = false;
  let hasTime = false;

  // Explicit calendar dates.
  let match = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(text);
  if (match) {
    y = Number(match[1]); m = Number(match[2]); d = Number(match[3]); hasDate = true;
  } else {
    match = /(?:^|[^\d])(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?(?![\d])/.exec(text);
    if (match) {
      const year = match[3] ? Number(match[3]) : base.y;
      y = year < 100 ? 2000 + year : year;
      m = Number(match[2]); d = Number(match[1]); hasDate = true;
    }
  }

  // Relative dates.
  if (/\b(today|now|this morning|this afternoon|this evening|tonight)\b/.test(text)) hasDate = true;
  if (/\b(yesterday|last night)\b|कल|निन्ने|ನಿನ್ನೆ/.test(text)) {
    const t = addDays(base.y, base.m, base.d, -1); y = t.y; m = t.m; d = t.d; hasDate = true;
  }
  if (/day before yesterday/.test(text)) {
    const t = addDays(base.y, base.m, base.d, -2); y = t.y; m = t.m; d = t.d; hasDate = true;
  }
  const ago = /(\d{1,2})\s+days?\s+ago/.exec(text);
  if (ago) {
    const t = addDays(base.y, base.m, base.d, -Number(ago[1])); y = t.y; m = t.m; d = t.d; hasDate = true;
  }
  const weekday = new RegExp(`\\b(last\\s+)?(${WEEKDAYS.join("|")})\\b`).exec(text);
  if (weekday) {
    const target = WEEKDAYS.indexOf(weekday[2]);
    const current = new Date(Date.UTC(base.y, base.m - 1, base.d)).getUTCDay();
    let back = (current - target + 7) % 7;
    if (weekday[1] && back === 0) back = 7;
    const t = addDays(base.y, base.m, base.d, -back); y = t.y; m = t.m; d = t.d; hasDate = true;
  }

  // Explicit clock time.
  const ampm = /(\d{1,2})(?::(\d{2}))?\s*(am|pm)/.exec(text);
  if (ampm) {
    h = Number(ampm[1]) % 12;
    if (ampm[3] === "pm") h += 12;
    min = ampm[2] ? Number(ampm[2]) : 0;
    hasTime = true;
  } else {
    const clock = /(?:^|[^\d])(\d{1,2}):(\d{2})(?![\d])/.exec(text);
    if (clock) { h = Number(clock[1]); min = Number(clock[2]); hasTime = true; }
  }

  // Part of day.
  if (!hasTime) {
    if (/\bnoon\b/.test(text)) { h = 12; hasTime = true; }
    else if (/\bmidnight\b/.test(text)) { h = 0; hasTime = true; }
    else if (/\bmorning\b/.test(text)) { h = 9; hasTime = true; }
    else if (/\bafternoon\b/.test(text)) { h = 14; hasTime = true; }
    else if (/\bevening\b/.test(text)) { h = 18; hasTime = true; }
    else if (/\btonight\b|\bnight\b/.test(text)) { h = 21; hasTime = true; }
  }

  if (!hasDate && !hasTime) return null;
  if (m < 1 || m > 12 || d < 1 || d > 31 || h > 23 || min > 59) return null;

  const chosen = Date.UTC(y, m - 1, d, h, min);
  const current = Date.UTC(base.y, base.m - 1, base.d, base.h, base.min);
  const chosenDay = Date.UTC(y, m - 1, d);
  const today = Date.UTC(base.y, base.m - 1, base.d);
  if (chosenDay > today) return null;              // a future date makes no sense for a report
  if (chosen > current && !hasDate) {              // a bare time later today means yesterday
    const t = addDays(y, m, d, -1); y = t.y; m = t.m; d = t.d;
  }
  return `${y}-${pad(m)}-${pad(d)} ${pad(h)}:${pad(min)}`;
}

// ---------- answer parsers ----------
export function parseReportType(text: string): AssistantReportType | null {
  const t = text.toLowerCase();
  const found = ["found", "find", "got it", "picked up", "mila", "mil gaya", "मिला", "ಮಿಲ್", "ಸಿಕ್ಕಿತು"];
  const lost = ["lost", "lose", "losing", "missing", "misplaced", "gum", "khoya", "kho gaya", "खोया", "गुम", "कಳೆದು", "ಕಳೆದು"];
  if (found.some((w) => hasKeyword(t, w))) return "found";
  if (lost.some((w) => hasKeyword(t, w))) return "lost";
  return null;
}

export function parseCategory(text: string): AssistantCategory | null {
  const t = text.toLowerCase();
  for (const c of ASSISTANT_CATEGORIES) {
    if (t === c.label.toLowerCase()) return c;
    if (c.keywords.some((k) => hasKeyword(t, k))) return c;
  }
  return null;
}

export function parseColor(text: string): string | undefined {
  const v = safeText(text, 40);
  return v && !isSkip(v) ? v : undefined;
}

export function parseBrand(text: string): string | undefined {
  const v = safeText(text, 80);
  return v && !isSkip(v) ? v : undefined;
}

const CAMPUS: Array<[RegExp, string]> = [
  [/library|granthalaya|ಗ್ರಂಥಾಲಯ|पुस्तकालय/, "Library"],
  [/canteen|cafeteria|mess|कैंटीन|कैंटीन/, "Canteen"],
  [/auditorium|सभागार|ಸಭಾಂಗಣ/, "Auditorium"],
  [/hostel|dorm|हॉस्टल|ಹಾಸ್ಟೆಲ್/, "Hostel"],
  [/bus\s*stop|bus\s*stand|बस स्टॉप|ಬಸ್ ನಿಲ್ದಾಣ/, "Bus stop"],
  [/main\s*gate|entrance|gate|मुख्य द्वार|ಮುಖ್ಯ ದ್ವಾರ/, "Main gate"],
  [/parking|पार्किंग|ಪಾರ್ಕಿಂಗ್/, "Parking area"],
  [/sports?\s*ground|playground|ground|मैदान|ಮೈದಾನ/, "Sports ground"],
  [/lab|laboratory|प्रयोगशाला|ಪ್ರಯೋಗಾಲಯ/, "Laboratory"],
  [/class\s*room|classroom|कक्षा|ತರಗತಿ/, "Classroom block"],
];
const VAGUE = /\b(somewhere|anywhere|don'?t know|dont know|not sure|no idea|idk|kahi|elli)\b|^(college|campus|school|here|there|unknown)[.!]?$/i;

export function parseLocation(text: string, existing?: string): string | null {
  const v = safeText(text, 160);
  if (!v) return null;
  const block = /block\s*([a-d])\b/i.exec(v);
  if (block) return `Block ${block[1].toUpperCase()}`;
  if (existing && v.toLowerCase() === existing.toLowerCase()) return existing;
  for (const [re, label] of CAMPUS) if (re.test(v.toLowerCase())) return label;
  if (VAGUE.test(v)) return null;
  return v;
}

export function parseContact(text: string): AssistantContact | null {
  const t = text.toLowerCase();
  if (/e-?mail|mail|college email|ईमेल|ಇಮೇಲ್/.test(t)) return "college email";
  if (/chat|in-?app|app|message|मैसेज|ಚಾಟ್/.test(t)) return "in-app chat";
  return null;
}

export function cleanItemName(text: string): string {
  const v = safeText(text, 120)
    .replace(/^(i\s+(lost|found)\s+(my|a|an|the)?\s*)/i, "")
    .replace(/^(my|a|an|the)\s+/i, "")
    .replace(/[.!?]+$/, "");
  return v.trim();
}

// ---------- prompts ----------
export function promptFor(state: AssistantState): string {
  const lost = state.report_type !== "found";
  switch (state.step) {
    case "report_type": return "**Did you LOSE something or FIND something?**";
    case "item_name": return `What did you **${lost ? "lose" : "find"}**? A short name is enough.`;
    case "category": return `Which category fits best?\n${ASSISTANT_CATEGORIES.map((c) => c.label).join(" · ")}`;
    case "color": return `What colour is it? (Type "skip" if unsure.)`;
    case "brand": return `Any brand? (Optional — type "skip" if not sure.)`;
    case "description":
      return state.category_value === "identity_cards"
        ? "What name or roll number is printed on the ID card? (Please don't share Aadhaar, bank or card numbers.)"
        : lost
          ? "Any distinguishing marks, stickers, scratches or contents? (Type \"skip\" if none.)"
          : "Any visible distinguishing marks, stickers or contents? (Type \"skip\" if none.)";
    case "location":
      return lost
        ? "Where did you last see it? Pick a campus place — Library, Canteen, Block A–D, Hostel, Ground, Bus stop…"
        : "Where did you find it? Pick a campus place — Library, Canteen, Block A–D, Hostel, Ground, Bus stop…";
    case "date_time": return `When did this happen? You can say "yesterday evening" or give a date and time.`;
    case "holding_location": return `Where is the item now? e.g. "with me" or "security desk".`;
    case "contact_preference": return "How should someone contact you if there's a match? **In-app chat** or **college email**?";
    case "confirm": return "Shall I submit this report?";
    default: return "This report is already submitted. Click Start over to file another one.";
  }
}

export function quickReplies(state: AssistantState): string[] {
  switch (state.step) {
    case "report_type": return ["Lost", "Found"];
    case "category": return ASSISTANT_CATEGORIES.map((c) => c.label);
    case "color": return ["Black", "White", "Blue", "Red", "Skip"];
    case "brand": return ["Skip"];
    case "holding_location": return ["With me", "Security desk"];
    case "contact_preference": return ["In-app chat", "College email"];
    case "confirm": return ["Yes, submit", "No, change something"];
    default: return [];
  }
}

export function summaryText(state: AssistantState): string {
  const rows: Array<[string, string | undefined]> = [
    ["Type", state.report_type === "lost" ? "Lost" : "Found"],
    ["Item", state.item_name],
    ["Category", state.category],
    ["Colour", state.color],
    ["Brand", state.brand],
    ["Details", state.description],
    ["Location", state.location],
    ["When", state.date_time],
    ...(state.report_type === "found" ? [["Now at", state.holding_location] as [string, string]] : []),
    ["Contact", state.contact_preference],
  ];
  return "Here's what I have:\n" + rows.filter(([, v]) => v).map(([k, v]) => `• **${k}:** ${v}`).join("\n");
}

// ---------- flow ----------
const CHANGE_FIELDS: Array<[RegExp, AssistantStep]> = [
  [/item|name|what it is/, "item_name"],
  [/category|type of item/, "category"],
  [/colou?r/, "color"],
  [/brand|make/, "brand"],
  [/desc|detail|mark|scratch|content/, "description"],
  [/location|where|place/, "location"],
  [/date|time|when/, "date_time"],
  [/holding|where it is now|security desk/, "holding_location"],
  [/contact|chat|email/, "contact_preference"],
];

function nextStep(state: AssistantState, current: AssistantStep): AssistantStep {
  const index = FIELD_ORDER.indexOf(current);
  for (let i = index + 1; i < FIELD_ORDER.length; i++) {
    const step = FIELD_ORDER[i];
    if (step === "holding_location" && state.report_type !== "found") continue;
    return step;
  }
  return "confirm";
}

function markAsked(state: AssistantState, step: AssistantStep) {
  const asked = new Set(state.asked ?? []);
  asked.add(step);
  state.asked = [...asked];
}

const FIELD_VALUE: Record<string, (state: AssistantState) => unknown> = {
  report_type: (s) => s.report_type,
  item_name: (s) => s.item_name,
  category: (s) => s.category,
  color: (s) => s.color,
  brand: (s) => s.brand,
  description: (s) => s.description,
  location: (s) => s.location,
  date_time: (s) => s.date_time,
  holding_location: (s) => s.holding_location,
  contact_preference: (s) => s.contact_preference,
};

/** First required question that is still unanswered (used after photo auto-fill). */
export function firstMissingStep(state: AssistantState): AssistantStep {
  const asked = new Set(state.asked ?? []);
  for (const step of FIELD_ORDER) {
    if (step === "holding_location" && state.report_type !== "found") continue;
    if (asked.has(step)) continue;
    if (!FIELD_VALUE[step](state)) return step;
  }
  return "confirm";
}

const VALUE_TO_LABEL: Record<string, string> = {
  identity_cards: "ID card", wallets: "Wallet", phones: "Phone", bags: "Bag",
  keys: "Keys", books: "Books", clothing: "Clothing", electronics: "Electronics",
  chargers: "Electronics", watches: "Other", documents: "Other",
  accessories: "Other", other: "Other",
};

export function categoryFromValue(value: string): AssistantCategory | null {
  const label = VALUE_TO_LABEL[value.trim().toLowerCase()];
  return label ? ASSISTANT_CATEGORIES.find((c) => c.label === label) ?? null : null;
}

/** What /api/ai/analyze returns, reduced to the fields the assistant can use. */
export type AssistantPhotoAnalysis = {
  item_name?: string;
  category?: string;          // app category value, e.g. "phones"
  ai_category?: string;       // raw model label, e.g. "phone"
  primary_color?: string;
  brand?: string | null;
  description?: string;
  distinguishing_features?: string[];
  confidence?: { brand?: number };
};

/**
 * Merges a photo analysis into the current conversation, filling only fields
 * the student has not already supplied, then jumps to the next missing question.
 */
export function mergeAnalysis(state: AssistantState, analysis: AssistantPhotoAnalysis): AssistantState {
  const next: AssistantState = { ...state, asked: [...(state.asked ?? [])] };
  if (!next.item_name && analysis.item_name) next.item_name = safeText(analysis.item_name, 120);

  if (!next.category) {
    const category =
      parseCategory(analysis.ai_category ?? "") ??
      categoryFromValue(analysis.category ?? "");
    if (category) {
      next.category = category.label;
      next.category_value = category.value;
    }
  }

  if (!next.color && analysis.primary_color) next.color = safeText(analysis.primary_color, 40);
  if (!next.brand && analysis.brand && (analysis.confidence?.brand ?? 1) >= 0.5) {
    next.brand = safeText(analysis.brand, 80);
  }

  // For ID cards the model must not transcribe identity details; ask the
  // student for just the name or roll number instead of auto-filling.
  if (!next.description && next.category_value !== "identity_cards") {
    const extra = (analysis.distinguishing_features ?? []).slice(0, 3).join("; ");
    const description = [analysis.description, extra].filter(Boolean).join(" — ");
    if (description) next.description = safeText(description, 1000);
  }

  if (next.step !== "done") next.step = firstMissingStep(next);
  return next;
}

/** Applies one user answer and returns the next question. Pure and deterministic. */
export function advance(previous: AssistantState, raw: string, now: Date = new Date()): AssistantTurn {
  const state: AssistantState = { ...previous };
  const text = raw.trim();
  if (!text) return { state, reply: promptFor(state) };
  if (state.step === "done") return { state, reply: promptFor(state) };

  switch (state.step) {
    case "report_type": {
      const type = parseReportType(text);
      if (!type) return { state, reply: "Sorry, I didn't catch that. **Did you LOSE something or FIND something?**" };
      state.report_type = type;
      state.step = "item_name";
      break;
    }
    case "item_name": {
      const name = cleanItemName(text);
      if (name.length < 2) return { state, reply: "What is the item? A short name is enough (e.g. black wallet)." };
      state.item_name = name;
      state.step = "category";
      break;
    }
    case "category": {
      const category = parseCategory(text);
      if (!category) return { state, reply: `Which category fits best?\n${ASSISTANT_CATEGORIES.map((c) => c.label).join(" · ")}` };
      state.category = category.label;
      state.category_value = category.value;
      state.step = "color";
      break;
    }
    case "color": {
      state.color = parseColor(text);
      state.step = "brand";
      break;
    }
    case "brand": {
      state.brand = parseBrand(text);
      state.step = "description";
      break;
    }
    case "description": {
      if (state.category_value === "identity_cards") {
        const value = safeText(text, 120);
        if (value.length < 2) return { state, reply: promptFor(state) };
        state.id_details = value;
        state.description = "College ID card — identifying details kept private for verification.";
      } else if (isSkip(text)) {
        state.description = state.item_name ?? "No further details";
      } else {
        const value = safeText(text, 1000);
        if (value.length < 2) return { state, reply: promptFor(state) };
        state.description = value;
      }
      state.step = "location";
      break;
    }
    case "location": {
      const location = parseLocation(text, state.location);
      if (!location) {
        if ((state.location_followups ?? 0) >= 1) {
          state.location = "Other";
          state.step = nextStep(state, "location");
        } else {
          state.location_followups = 1;
          return { state, reply: "Could you be a bit more specific? For example: Library, Canteen, Block A, Hostel, Ground or Bus stop." };
        }
      } else {
        state.location = location;
        state.step = nextStep(state, "location");
      }
      break;
    }
    case "date_time": {
      const when = parseDateTime(text, now);
      if (!when) return { state, reply: "I couldn't work that out. Try \"yesterday evening\", \"today at 5 pm\" or a date like 2026-05-12." };
      state.date_time = when;
      state.step = nextStep(state, "date_time");
      break;
    }
    case "holding_location": {
      if (isSkip(text)) {
        state.holding_location = "Not specified";
      } else {
        const value = safeText(text, 200);
        if (value.length < 2) return { state, reply: promptFor(state) };
        state.holding_location = value;
      }
      state.step = "contact_preference";
      break;
    }
    case "contact_preference": {
      const contact = parseContact(text);
      if (!contact) return { state, reply: "Please choose **In-app chat** or **college email**." };
      state.contact_preference = contact;
      state.step = "confirm";
      markAsked(state, "contact_preference");
      return { state, reply: `${summaryText(state)}\n\n**Shall I submit this report?**` };
    }
    case "confirm": {
      if (/\b(change|edit|wrong|actually|instead|correct)\b/i.test(text)) {
        const field = CHANGE_FIELDS.find(([re]) => re.test(text.toLowerCase()));
        if (field && !(field[1] === "holding_location" && state.report_type !== "found")) {
          state.step = field[1];
          return { state, reply: `Sure — ${promptFor(state)}` };
        }
      }
      if (/\b(yes|yeah|yep|yup|ok|okay|sure|submit|confirm|haan|ha|हाँ|हां|ಹೌದು)\b/i.test(text)) {
        state.step = "done";
        return { state, reply: "Submitting your report…", done: true };
      }
      if (/\b(no|nope|nah|cancel|wait|नहीं|ना|ಇಲ್ಲ|ಬೇಡ)\b/i.test(text)) {
        return { state, reply: "No problem. Tell me what to change (item, category, colour, brand, details, location, date/time, contact), or click Start over." };
      }
      return { state, reply: "**Shall I submit this report?** Please reply yes or no." };
    }
    default:
      return { state, reply: promptFor(state) };
  }

  markAsked(state, previous.step);
  let reply = promptFor(state);
  if (
    previous.step === "description" &&
    state.category_value === "identity_cards" &&
    state.report_type === "lost"
  ) {
    reply = `Thanks — don't worry, ID cards are usually kept safe at the security desk. 🔒\n\n${reply}`;
  }
  return { state, reply };
}

// ---------- output ----------
export type AssistantReportInput = {
  type: AssistantReportType;
  item_name: string;
  category: string;
  description: string;
  brand?: string;
  color?: string;
  event_date: string;
  event_time?: string;
  location: string;
  handover_location?: string;
  verification_info?: string;
  contact_preference?: AssistantContact;
  image_path?: string;
};

export function toReportInput(state: AssistantState, now: Date = new Date()): AssistantReportInput {
  const [date, time] = (state.date_time ?? "").split(" ");
  const itemName = state.item_name ?? "Item";
  return {
    type: state.report_type ?? "lost",
    item_name: itemName,
    category: state.category_value ?? "other",
    description: state.description ?? `${itemName} — details not provided`,
    brand: state.brand,
    color: state.color,
    event_date: /^\d{4}-\d{2}-\d{2}$/.test(date ?? "") ? date : todayIST(now),
    event_time: /^\d{2}:\d{2}$/.test(time ?? "") ? time : undefined,
    location: state.location ?? "Other",
    handover_location: state.report_type === "found" ? state.holding_location : undefined,
    verification_info: state.id_details ? `ID card details (private): ${state.id_details}` : undefined,
    contact_preference: state.contact_preference,
    image_path: state.image_path,
  };
}

export type AssistantFinalReport = {
  report_type: AssistantReportType | null;
  item_name: string | null;
  category: string | null;
  color: string | null;
  brand: string | null;
  description: string | null;
  location: string | null;
  date_time: string | null;
  holding_location: string | null;
  contact_preference: AssistantContact | null;
  status: "open";
};

export function finalReportJson(state: AssistantState): AssistantFinalReport {
  return {
    report_type: state.report_type ?? null,
    item_name: state.item_name ?? null,
    category: state.category ?? null,
    color: state.color ?? null,
    brand: state.brand ?? null,
    description: state.description ?? null,
    location: state.location ?? null,
    date_time: state.date_time ?? null,
    holding_location: state.report_type === "found" ? state.holding_location ?? null : null,
    contact_preference: state.contact_preference ?? null,
    status: "open",
  };
}

const STEPS: AssistantStep[] = [
  "report_type", "item_name", "category", "color", "brand", "description",
  "location", "date_time", "holding_location", "contact_preference", "confirm", "done",
];

/** Never trust a browser-supplied state object: keep only known, valid fields. */
export function sanitizeState(raw: unknown): AssistantState {
  const s = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const text = (key: string, max: number) =>
    typeof s[key] === "string" ? safeText(s[key] as string, max) : undefined;

  const out: AssistantState = {
    step: STEPS.includes(s.step as AssistantStep) ? (s.step as AssistantStep) : "report_type",
    locale: s.locale === "hi" || s.locale === "kn" ? s.locale : "en",
  };
  if (s.report_type === "lost" || s.report_type === "found") out.report_type = s.report_type;
  out.item_name = text("item_name", 120);
  const category = typeof s.category === "string" ? ASSISTANT_CATEGORIES.find((c) => c.label === s.category) : undefined;
  if (category) { out.category = category.label; out.category_value = category.value; }
  out.color = text("color", 40);
  out.brand = text("brand", 80);
  out.description = text("description", 1000);
  out.id_details = text("id_details", 120);
  out.location = text("location", 160);
  const dateTime = text("date_time", 20);
  if (dateTime && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(dateTime)) out.date_time = dateTime;
  out.holding_location = text("holding_location", 200);
  if (s.contact_preference === "in-app chat" || s.contact_preference === "college email") out.contact_preference = s.contact_preference;
  if (typeof s.image_path === "string" && /^[0-9a-f-]{8,64}$/i.test(s.image_path)) out.image_path = s.image_path;
  if (typeof s.location_followups === "number" && s.location_followups >= 0 && s.location_followups <= 2) out.location_followups = s.location_followups;
  if (Array.isArray(s.asked)) {
    out.asked = s.asked
      .filter((step): step is AssistantStep => STEPS.includes(step as AssistantStep))
      .slice(0, 16);
  }
  return out;
}
