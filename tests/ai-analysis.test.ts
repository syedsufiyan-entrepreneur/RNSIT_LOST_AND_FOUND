import { describe, it, expect } from "vitest";
import { mapCategory, normalizeAnalysis, redactSensitive } from "@/lib/ai-analysis";

describe("AI category mapping", () => {
  it.each([
    ["phone", "phones"], ["smartphone", "phones"], ["ID card", "identity_cards"],
    ["identity card", "identity_cards"], ["wallet", "wallets"], ["backpack", "bags"],
    ["charger", "chargers"], ["earphones", "electronics"], ["watch", "watches"],
    ["jewellery", "accessories"], ["umbrella", "other"],
  ])("maps %s -> %s", (input, expected) => expect(mapCategory(input)).toBe(expected));

  it("accepts an app category and falls back to other", () => {
    expect(mapCategory("wallets")).toBe("wallets");
    expect(mapCategory("weapons")).toBe("other");
    expect(mapCategory("")).toBe("other");
  });
});

describe("sensitive-data redaction", () => {
  it("removes phone numbers, e-mails and ID-like tokens", () => {
    const { text, redacted } = redactSensitive("Roll 1RN21CS001, call +91 98765 43210 or a@b.com");
    expect(redacted).toBe(true);
    expect(text).not.toContain("1RN21CS001");
    expect(text).not.toContain("98765");
    expect(text).not.toContain("a@b.com");
  });

  it("leaves ordinary descriptions untouched", () => {
    const input = "Black leather wallet with a scratch and a metal keychain";
    expect(redactSensitive(input)).toEqual({ text: input, redacted: false });
  });
});

describe("normalizeAnalysis", () => {
  it("returns safe defaults for empty output", () => {
    const r = normalizeAnalysis({});
    expect(r.category).toBe("other");
    expect(r.condition).toBe("good");
    expect(r.image_quality).toBe("good");
    expect(r.brand).toBeNull();
    expect(r.contains_sensitive_info).toBe(false);
    expect(r.confidence).toEqual({ category: 0, color: 0, brand: 0 });
  });

  it("clamps confidence values to 0..1", () => {
    const r = normalizeAnalysis({ confidence: { category: 1.4, color: -0.3, brand: 0.72 } });
    expect(r.confidence).toEqual({ category: 1, color: 0, brand: 0.72 });
  });

  it("caps the description at 20 words", () => {
    const words = Array.from({ length: 25 }, (_, i) => `word${i}`).join(" ");
    const r = normalizeAnalysis({ description: words });
    expect(r.description.split(/\s+/)).toHaveLength(20);
    expect(r.description.endsWith("…")).toBe(true);
  });

  it("flags identity cards as sensitive and never returns id_card_text", () => {
    const r = normalizeAnalysis({
      category: "ID card", item_name: "College ID card", contains_sensitive_info: false,
      id_card_text: { name: "Jane Doe", roll_number: "1RN21CS001", department: "CSE" },
    });
    expect(r.category).toBe("identity_cards");
    expect(r.contains_sensitive_info).toBe(true);
    expect(r.sensitive_elements.length).toBeGreaterThan(0);
    expect(r).not.toHaveProperty("id_card_text");
  });

  it("redacts leaked personal data and reports that it did", () => {
    const r = normalizeAnalysis({
      item_name: "Student ID 1RN21CS001", description: "Card belonging to 1RN21CS001",
      contains_sensitive_info: true, sensitive_elements: ["face", "roll number"],
    });
    expect(r.redacted).toBe(true);
    expect(r.item_name).not.toContain("1RN21CS001");
    expect(r.description).not.toContain("1RN21CS001");
    expect(r.contains_sensitive_info).toBe(true);
  });

  it("drops placeholder list entries", () => {
    const r = normalizeAnalysis({ sensitive_elements: ["none"], other_items: ["none"], distinguishing_features: ["n/a"] });
    expect(r.sensitive_elements).toEqual([]);
    expect(r.other_items).toEqual([]);
    expect(r.distinguishing_features).toEqual([]);
    expect(r.contains_sensitive_info).toBe(false);
  });

  it("keeps a poor image-quality flag and notes", () => {
    const r = normalizeAnalysis({ image_quality: "poor", notes: "Too blurry to identify." });
    expect(r.image_quality).toBe("poor");
    expect(r.notes).toBe("Too blurry to identify.");
  });
});
