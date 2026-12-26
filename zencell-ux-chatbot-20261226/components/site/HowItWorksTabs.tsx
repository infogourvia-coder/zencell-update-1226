"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight } from "lucide-react";

type TabKey = "manufacturing" | "franchise";

const STEPS: Record<TabKey, Array<{ num: string; title: string; desc: string }>> = {
  manufacturing: [
    {
      num: "01",
      title: "Share formulation & pack needs",
      desc: "Send your dosage form, composition list, and approximate order quantity.",
    },
    {
      num: "02",
      title: "Review availability & documentation",
      desc: "Our team shares confirmation, applicable documentation requirements, and next steps.",
    },
    {
      num: "03",
      title: "Confirm order & dispatch",
      desc: "Finalize pack design, brand artwork, and production scheduling directly with our team.",
    },
  ],
  franchise: [
    {
      num: "01",
      title: "Select your target area",
      desc: "Share your state, district, and preferred therapeutic or veterinary categories.",
    },
    {
      num: "02",
      title: "Verify documentation",
      desc: "Our team reviews your requirement and applicable drug licence details for your area.",
    },
    {
      num: "03",
      title: "Start with your selected list",
      desc: "Receive the published product list and proceed after mutual confirmation.",
    },
  ],
};

export function HowItWorksTabs({
  manufacturingHref,
  franchiseHref,
}: {
  manufacturingHref: string;
  franchiseHref: string;
}) {
  const [active, setActive] = useState<TabKey>("manufacturing");
  const reduced = useReducedMotion();

  const steps = STEPS[active];
  const ctaHref = active === "manufacturing" ? manufacturingHref : franchiseHref;
  const ctaLabel =
    active === "manufacturing" ? "Explore third-party manufacturing" : "Explore PCD pharma franchise";

  return (
    <div className="space-y-6">
      <div
        role="tablist"
        aria-label="Partnership workflow"
        className="inline-flex w-full rounded-full border border-[#0B1F3A]/10 bg-white p-1.5 shadow-sm sm:w-auto"
      >
        <button
          type="button"
          role="tab"
          aria-selected={active === "manufacturing"}
          onClick={() => setActive("manufacturing")}
          className={`min-h-[44px] flex-1 rounded-full px-4 text-sm font-semibold transition-colors sm:flex-none sm:px-6 ${
            active === "manufacturing"
              ? "bg-[#0B1F3A] text-white shadow-sm"
              : "text-[#42546b] hover:text-[#0B1F3A]"
          }`}
        >
          Manufacturing
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={active === "franchise"}
          onClick={() => setActive("franchise")}
          className={`min-h-[44px] flex-1 rounded-full px-4 text-sm font-semibold transition-colors sm:flex-none sm:px-6 ${
            active === "franchise"
              ? "bg-[#0B1F3A] text-white shadow-sm"
              : "text-[#42546b] hover:text-[#0B1F3A]"
          }`}
        >
          PCD Franchise
        </button>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={active}
          role="tabpanel"
          initial={reduced ? { opacity: 1 } : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
          transition={{ duration: reduced ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="grid gap-4 md:grid-cols-3 md:gap-6"
        >
          {steps.map((step) => (
            <div
              key={step.num}
              className="rounded-2xl border border-white/90 bg-white/90 p-6 shadow-sm"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#0D727D] text-sm font-bold text-white">
                {step.num}
              </span>
              <h3 className="mt-4 text-lg font-semibold text-[#0B1F3A]">{step.title}</h3>
              <p className="mt-2 text-base leading-relaxed text-[#42546b]">{step.desc}</p>
            </div>
          ))}
        </motion.div>
      </AnimatePresence>

      <div>
        <Link href={ctaHref} className="site-btn-secondary w-full sm:w-auto">
          {ctaLabel}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
