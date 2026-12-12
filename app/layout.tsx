import type { Metadata, Viewport } from "next";
import { display, body, mono } from "./fonts";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: "RNSIT Lost & Found",
  title: {
    default: "RNSIT Lost & Found",
    template: "%s | RNSIT Lost & Found",
  },
  description: "Report, search and recover lost belongings across the RNSIT campus. Verified @rnsit.ac.in accounts only.",
  keywords: ["RNSIT", "lost and found", "campus", "lost items", "found items", "RNS Institute of Technology"],
  authors: [{ name: "RNSIT Lost & Found" }],
  creator: "RNSIT Lost & Found",
  category: "education",
  openGraph: {
    type: "website",
    siteName: "RNSIT Lost & Found",
    title: "RNSIT Lost & Found",
    description: "Report, search and recover lost belongings across the RNSIT campus.",
    url: siteUrl,
  },
  twitter: {
    card: "summary",
    title: "RNSIT Lost & Found",
    description: "Report, search and recover lost belongings across the RNSIT campus.",
  },
  robots: { index: true, follow: true },
};

// Ensure viewport meta tag is present in HTML head
export const viewport: Viewport = {
  themeColor: "#080810",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-[70] focus:rounded-xl focus:border focus:border-accent/40 focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:shadow-lg">Skip to content</a>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}