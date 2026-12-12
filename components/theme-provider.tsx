"use client";
import { useEffect, useState } from "react";
import { ThemeProvider as P, useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => (
  <P attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange>{children}</P>
);

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const isDark = resolvedTheme === "dark";
  // Until mounted, the server and the first client render must agree. `resolvedTheme`
  // is only known after next-themes hydrates, so keep the pre-mount labels stable.
  const toggleLabel = mounted && isDark ? "Switch to light theme" : "Switch to dark theme";

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={toggleLabel}
      aria-pressed={mounted ? isDark : undefined}
      title={toggleLabel}
      className="grid h-9 w-9 place-items-center rounded-lg border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-muted hover:text-foreground"
    >
      {/* Keying the icon replays a small CSS pop when the theme changes. */}
      <span key={mounted ? (isDark ? "moon" : "sun") : "pending"} className={mounted ? "animate-theme-pop grid place-items-center" : "grid place-items-center"}>
        {mounted ? isDark ? <Moon className="h-4 w-4" aria-hidden /> : <Sun className="h-4 w-4" aria-hidden /> : <span className="h-4 w-4" aria-hidden />}
      </span>
    </button>
  );
}
