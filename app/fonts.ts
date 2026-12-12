import { Plus_Jakarta_Sans, Inter, JetBrains_Mono } from "next/font/google";

/**
 * Self-hosted at build time by next/font/google (no request to Google at
 * runtime). Only the weights the UI actually uses are downloaded, and
 * `display: "swap"` keeps first paint fast.
 */
export const display = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-display",
  display: "swap",
});

export const body = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-body",
  display: "swap",
});

export const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500"],
  variable: "--font-mono",
  display: "swap",
});
