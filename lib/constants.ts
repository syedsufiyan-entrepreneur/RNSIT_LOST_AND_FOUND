export const CATEGORIES = [
  ["electronics", "Electronics"], ["phones", "Phones"], ["wallets", "Wallets"], ["identity_cards", "Identity cards"],
  ["books", "Books"], ["bags", "Bags"], ["keys", "Keys"], ["watches", "Watches"], ["clothing", "Clothing"],
  ["documents", "Documents"], ["chargers", "Chargers"], ["accessories", "Accessories"], ["other", "Other"],
] as const;
export const CATEGORY_VALUES = CATEGORIES.map((c) => c[0]) as unknown as [string, ...string[]];
export const categoryLabel = (v: string) => CATEGORIES.find((c) => c[0] === v)?.[1] ?? v;
// Edit this list to match your campus. Free text is also accepted by the forms.
export const CAMPUS_LOCATIONS = ["Main gate", "Library", "Canteen", "Classroom block", "Laboratory", "Auditorium", "Sports ground", "Parking area", "Hostel", "Bus stop", "Other"];
export const ADMIN_REQUIRE_MFA = (process.env.ADMIN_REQUIRE_MFA ?? "true") !== "false";
