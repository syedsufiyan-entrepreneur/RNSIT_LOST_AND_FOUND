"use client";

import { useEffect } from "react";

/**
 * Last-resort error boundary: it replaces the root layout, so it must render its
 * own <html>/<body> and cannot rely on Tailwind or the theme provider.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          padding: 24,
          background: "#080810",
          color: "#f2f2fa",
          fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
        }}
      >
        <main style={{ maxWidth: "32rem", textAlign: "center" }}>
          <h1 style={{ fontSize: "1.75rem", lineHeight: 1.2, margin: "0 0 12px" }}>Something went wrong</h1>
          <p style={{ color: "#b8b8c8", fontSize: "0.95rem", lineHeight: 1.6, margin: "0 0 24px" }}>
            The application hit an unexpected error. Please try again.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            style={{
              minHeight: 44,
              minWidth: 44,
              padding: "0.75rem 1.5rem",
              borderRadius: 12,
              border: 0,
              background: "linear-gradient(135deg, #7c6fe0, #2575fc)",
              color: "#fff",
              fontSize: "0.95rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
