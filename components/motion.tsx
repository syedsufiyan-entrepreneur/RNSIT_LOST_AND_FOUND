"use client";
import * as React from "react";
import { motion, useReducedMotion, type Variants } from "framer-motion";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

// Shared easing so every entrance feels like the same product.
const EASE = [0.22, 1, 0.36, 1] as const;

/** Fades a block in when it scrolls into view. Falls back to a plain div for reduced motion. */
export function Reveal({ children, className, delay = 0, y = 16, once = true }: {
  children: React.ReactNode; className?: string; delay?: number; y?: number; once?: boolean;
}) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once, margin: "-80px" }}
      transition={{ duration: 0.4, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

const listContainer: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05, delayChildren: 0.03 } },
};
const listItem: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: EASE } },
};

/** Staggers its direct children as they enter the viewport (cards, rows, notifications). */
export function StaggerList({ children, className, once = true }: {
  children: React.ReactNode; className?: string; once?: boolean;
}) {
  const reduce = useReducedMotion();
  const items = React.Children.toArray(children);
  if (reduce) return <div className={className}>{items}</div>;
  return (
    <motion.div className={className} initial="hidden" whileInView="show" viewport={{ once, margin: "-30px" }} variants={listContainer}>
      {items.map((child, i) => (
        <motion.div key={i} variants={listItem}>{child}</motion.div>
      ))}
    </motion.div>
  );
}

/** Small lift-and-tap affordance for interactive cards. */
export function Hover({ children, className, lift = 3 }: { children: React.ReactNode; className?: string; lift?: number }) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      whileHover={{ y: -lift }}
      whileTap={{ scale: 0.995 }}
      transition={{ type: "spring", stiffness: 320, damping: 26 }}
    >
      {children}
    </motion.div>
  );
}

/** Fades each route in after navigation. Keyed on the pathname so it replays per page. */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  const pathname = usePathname();
  if (reduce) return <>{children}</>;
  return (
    <motion.div
      key={pathname}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: EASE }}
      className={cn("min-w-0")}
    >
      {children}
    </motion.div>
  );
}
