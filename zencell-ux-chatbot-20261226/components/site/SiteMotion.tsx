"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";

type FadeUpProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
};

/**
 * Gentle fade-up on scroll (450–550ms). Content stays visible if JS motion is
 * disabled or if the user prefers reduced motion.
 */
export function FadeUp({ children, className, delay = 0 }: FadeUpProps) {
  const reduced = useReducedMotion();
  if (reduced) {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0.92, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Soft floating card lift for category tiles and feature cards.
 */
export function GlassCardMotion({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion();
  if (reduced) {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      className={className}
      whileHover={{ y: -4 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Subtle decorative drifting pellets echoing the ZenCell capsule motif
 * (teal, soft blue, white, gold). Purely decorative & aria-hidden.
 */
export function PelletField({ className = "" }: { className?: string }) {
  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`} aria-hidden="true">
      <span className="zc-drift-slow absolute left-[8%] top-[18%] h-3.5 w-3.5 rounded-full bg-[#12919E]/35 shadow-sm" />
      <span className="zc-drift-slower absolute left-[18%] top-[72%] h-2.5 w-2.5 rounded-full bg-[#C9A968]/55" />
      <span className="zc-drift-slow absolute right-[12%] top-[14%] h-4 w-4 rounded-full bg-[#3B7FC4]/28" />
      <span className="zc-drift-slower absolute right-[24%] top-[62%] h-3 w-3 rounded-full bg-white/90 ring-1 ring-[#12919E]/20" />
      <span className="zc-drift-slow absolute right-[6%] bottom-[20%] h-2.5 w-2.5 rounded-full bg-[#C9A968]/50" />
      <span className="zc-drift-slower absolute left-[46%] top-[10%] h-2 w-2 rounded-full bg-[#12919E]/30" />
    </div>
  );
}
