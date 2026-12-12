import type { MetadataRoute } from "next";

/** Public pages only. Signed-in and API routes are kept out of search results. */
export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  return {
    rules: [{
      userAgent: "*",
      allow: ["/", "/login", "/register", "/forgot-password", "/reset-password", "/safety", "/privacy"],
      disallow: ["/admin", "/api", "/auth", "/assistant", "/dashboard", "/matches", "/messages", "/my-reports", "/notifications", "/profile", "/report", "/reports", "/search"],
    }],
    sitemap: `${base}/sitemap.xml`,
  };
}
