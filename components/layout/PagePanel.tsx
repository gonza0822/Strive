"use client";

import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils/cn";

interface PagePanelProps {
  children: React.ReactNode;
  className?: string;
}

/** White runway on the paper background: blue edge, elevation, one-shot enter. */
export function PagePanel({ children, className }: PagePanelProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.section
      initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        "overflow-hidden rounded-lg border border-border border-l-4 border-l-cta bg-surface shadow-[0_24px_50px_-28px_rgba(15,23,42,0.5)]",
        className,
      )}
    >
      {children}
    </motion.section>
  );
}
