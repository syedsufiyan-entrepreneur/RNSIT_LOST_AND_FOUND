"use client";
import { useEffect } from "react";
import Lenis from "lenis";

/**
 * Lenis smooth scrolling for public pages only. The app dashboard keeps native
 * scrolling so long lists and chat stay predictable, and reduced-motion users
 * always get the browser default.
 */
export function SmoothScroll() {
  useEffect(() => {
    // Native touch scrolling already feels right; skipping Lenis also keeps the
    // main thread free on phones. Reduced-motion users always get the default.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (window.matchMedia("(pointer: coarse)").matches) return;
    const lenis = new Lenis({ duration: 1.05, smoothWheel: true, touchMultiplier: 1.4 });
    let frame = 0;
    const raf = (time: number) => { lenis.raf(time); frame = requestAnimationFrame(raf); };
    frame = requestAnimationFrame(raf);
    return () => { cancelAnimationFrame(frame); lenis.destroy(); };
  }, []);
  return null;
}
