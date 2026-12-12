import { z } from "zod";
import { CATEGORY_VALUES } from "./constants";

export const COLLEGE_DOMAIN = "@rnsit.ac.in";
export const collegeEmail = z.string().trim().toLowerCase().email("Enter a valid email")
  .refine((e) => e.endsWith(COLLEGE_DOMAIN) && /^[a-z0-9._%+-]+@rnsit\.ac\.in$/.test(e), "Use your @rnsit.ac.in college email");
const password = z.string().min(10, "At least 10 characters").max(72)
  .refine((p) => /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p), "Use upper-case, lower-case and a number");

export const registerSchema = z.object({
  full_name: z.string().trim().min(2, "Enter your name").max(100),
  email: collegeEmail, password, confirm: z.string(),
}).refine((d) => d.password === d.confirm, { path: ["confirm"], message: "Passwords do not match" });
export const loginSchema = z.object({ email: collegeEmail, password: z.string().min(1, "Enter your password").max(72) });
export const forgotSchema = z.object({ email: collegeEmail });
export const resetSchema = z.object({ password, confirm: z.string() }).refine((d) => d.password === d.confirm, { path: ["confirm"], message: "Passwords do not match" });

const optional = (max: number) => z.string().trim().max(max).optional().or(z.literal("")).transform((v) => (v ? v : undefined));
export const reportSchema = z.object({
  type: z.enum(["lost", "found"]),
  item_name: z.string().trim().min(2, "Enter the item name").max(120),
  category: z.enum(CATEGORY_VALUES),
  description: z.string().trim().min(5, "Add a short description").max(2000),
  brand: optional(80), color: optional(40),
  event_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date").refine((d) => new Date(d) <= new Date(), "Date cannot be in the future"),
  event_time: z.string().regex(/^\d{2}:\d{2}$/).optional().or(z.literal("")).transform((v) => (v ? v : undefined)),
  location: z.string().trim().min(2, "Enter a location").max(160),
  distinguishing_features: optional(1000),
  verification_info: optional(1000),   // private: only used for ownership verification
  handover_location: optional(200),    // private: found items
  contact_preference: z.enum(["in-app chat", "college email"]).optional(),   // private: how to reach the reporter
  image_path: optional(300),
});
export type ReportInput = z.input<typeof reportSchema>;
export const messageSchema = z.object({ conversation_id: z.string().uuid(), body: z.string().trim().min(1).max(2000) });
export const profileSchema = z.object({
  full_name: z.string().trim().min(2).max(100), department: optional(100),
  phone: z.string().trim().max(20).regex(/^[0-9+\-\s]*$/, "Digits only").optional().or(z.literal("")).transform((v) => (v ? v : undefined)),
});
export const reasonSchema = z.string().trim().min(5, "Give a short reason").max(500);
export const uuid = z.string().uuid();

/** Allowed image types/size — mirrored by the storage bucket configuration. */
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
