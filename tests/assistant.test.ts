import { describe, expect, it } from "vitest";
import {
  advance,
  finalReportJson,
  mergeAnalysis,
  newState,
  parseDateTime,
  promptFor,
  sanitizeState,
  summaryText,
  toReportInput,
  type AssistantState,
} from "@/lib/assistant";

// Fixed "now": 10 Feb 2026, 15:30 in India (10:00 UTC).
const NOW = new Date("2026-02-10T10:00:00Z");

function converse(messages: string[], start: AssistantState = newState()) {
  let state = start;
  let done = false;
  for (const message of messages) {
    const turn = advance(state, message, NOW);
    state = turn.state;
    done = done || Boolean(turn.done);
  }
  return { state, done };
}

describe("FindIt Assistant flow", () => {
  it("collects a lost report and produces the final JSON", () => {
    const { state, done } = converse([
      "lost",
      "black leather wallet",
      "Wallet",
      "black",
      "skip",
      "small scratch on the front",
      "Library",
      "yesterday evening",
      "in-app chat",
      "yes",
    ]);

    expect(done).toBe(true);
    expect(state.step).toBe("done");
    expect(finalReportJson(state)).toEqual({
      report_type: "lost",
      item_name: "black leather wallet",
      category: "Wallet",
      color: "black",
      brand: null,
      description: "small scratch on the front",
      location: "Library",
      date_time: "2026-02-09 18:00",
      holding_location: null,
      contact_preference: "in-app chat",
      status: "open",
    });
  });

  it("asks a found item where it is now and keeps that in the report", () => {
    const { state, done } = converse([
      "I found something",
      "blue water bottle",
      "Bottle",
      "blue",
      "skip",
      "has a sticker",
      "Canteen",
      "today at 2 pm",
      "security desk",
      "college email",
      "yes, submit",
    ]);

    expect(done).toBe(true);
    expect(state.holding_location).toBe("security desk");
    expect(state.date_time).toBe("2026-02-10 14:00");
    expect(finalReportJson(state).holding_location).toBe("security desk");
    expect(toReportInput(state, NOW)).toMatchObject({
      type: "found",
      category: "other",
      event_date: "2026-02-10",
      event_time: "14:00",
      handover_location: "security desk",
      contact_preference: "college email",
    });
  });

  it("asks only for the name or roll number on an ID card", () => {
    const { state } = converse(["lost", "college ID card", "ID card", "blue", "skip"]);
    expect(state.step).toBe("description");
    const question = promptFor(state);
    expect(question).toContain("name or roll number");
    expect(question).toContain("Aadhaar");

    const turn = advance(state, "Rahul 1RN21CS001", NOW);
    expect(turn.state.id_details).toBe("Rahul 1RN21CS001");
    expect(turn.state.description).not.toContain("1RN21CS001");
    expect(turn.reply).toContain("security desk");
    expect(toReportInput(turn.state, NOW).verification_info).toContain("1RN21CS001");
  });

  it("asks once for a more specific location", () => {
    const start: AssistantState = { ...newState(), step: "location", report_type: "lost", item_name: "keys" };
    const first = advance(start, "somewhere in college", NOW);
    expect(first.state.location).toBeUndefined();
    expect(first.state.location_followups).toBe(1);
    expect(first.reply).toContain("more specific");

    const second = advance(first.state, "Block B", NOW);
    expect(second.state.location).toBe("Block B");
  });

  it("supports changing a field instead of confirming", () => {
    const { state } = converse([
      "lost", "wallet", "Wallet", "black", "skip", "none", "Library", "today at 9 am", "in-app chat",
    ]);
    expect(state.step).toBe("confirm");
    const changed = advance(state, "no, change the location", NOW);
    expect(changed.state.step).toBe("location");
    expect(changed.reply.toLowerCase()).toContain("where did you last see it");
  });

  it("redacts long numbers from free-text answers", () => {
    const start: AssistantState = { ...newState(), step: "description", report_type: "lost", item_name: "phone" };
    const turn = advance(start, "kept Aadhaar 123456789012 inside", NOW);
    expect(turn.state.description).toContain("[redacted]");
    expect(turn.state.description).not.toContain("123456789012");
  });

  it("skips questions answered by a photo analysis", () => {
    const start: AssistantState = {
      ...newState(),
      step: "item_name",
      report_type: "lost",
      asked: ["report_type"],
      image_path: "12345678-abcd",
    };
    const merged = mergeAnalysis(start, {
      item_name: "black leather wallet",
      category: "wallets",
      ai_category: "wallet",
      primary_color: "black",
      brand: "Wildcraft",
      description: "Leather wallet with a scratch",
      distinguishing_features: ["scratch"],
      confidence: { brand: 0.9 },
    });
    expect(merged.item_name).toBe("black leather wallet");
    expect(merged.category).toBe("Wallet");
    expect(merged.color).toBe("black");
    expect(merged.brand).toBe("Wildcraft");
    expect(merged.description).toContain("scratch");
    expect(merged.step).toBe("location");
  });

  it("does not auto-fill identity details for an ID card", () => {
    const start: AssistantState = {
      ...newState(),
      step: "item_name",
      report_type: "lost",
      asked: ["report_type", "color", "brand"],
    };
    const merged = mergeAnalysis(start, {
      item_name: "college ID card",
      category: "identity_cards",
      ai_category: "id card",
      primary_color: "blue",
      description: "A card with a photo",
    });
    expect(merged.category).toBe("ID card");
    expect(merged.description).toBeUndefined();
    expect(merged.step).toBe("description");
    expect(promptFor(merged)).toContain("name or roll number");
  });
});

describe("date and time parsing", () => {
  it.each([
    ["yesterday evening", "2026-02-09 18:00"],
    ["today at 5 pm", "2026-02-10 17:00"],
    ["last night", "2026-02-09 21:00"],
    ["2026-02-08 09:15", "2026-02-08 09:15"],
    ["2 days ago around noon", "2026-02-08 12:00"],
    ["monday morning", "2026-02-09 09:00"],
  ])("parses %s", (input, expected) => {
    expect(parseDateTime(input, NOW)).toBe(expected);
  });

  it("rejects answers with no date or time", () => {
    expect(parseDateTime("not sure", NOW)).toBeNull();
  });

  it("rejects future dates", () => {
    expect(parseDateTime("2027-01-01 10:00", NOW)).toBeNull();
  });
});

describe("assistant safety helpers", () => {
  it("sanitizes a forged state from the browser", () => {
    const clean = sanitizeState({
      step: "confirm",
      report_type: "found",
      item_name: "wallet",
      category: "Wallet",
      category_value: "weapons",
      date_time: "not-a-date",
      contact_preference: "phone",
      image_path: "x",
      extra: "ignored",
    });
    expect(clean.category).toBe("Wallet");
    expect(clean.category_value).toBe("wallets");
    expect(clean.date_time).toBeUndefined();
    expect(clean.contact_preference).toBeUndefined();
    expect(clean.image_path).toBeUndefined();
    expect(clean.step).toBe("confirm");
  });

  it("builds a readable summary and nulls missing fields", () => {
    const state: AssistantState = { ...newState(), report_type: "lost", item_name: "keys" };
    expect(summaryText(state)).toContain("Item");
    const json = finalReportJson(state);
    expect(json.color).toBeNull();
    expect(json.holding_location).toBeNull();
    expect(json.status).toBe("open");
  });
});
