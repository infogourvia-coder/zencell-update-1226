"use client";

import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, Search } from "lucide-react";
import { HeroParticleCanvas, type HeroMode } from "@/components/site/HeroParticleCanvas";

const PATH_CONTENT: Record<
  HeroMode,
  {
    subcopy: string;
    primaryLabel: string;
    primaryHrefKey: "manufacturing" | "franchise";
    canvasLabel: string;
    canvasHint: string;
    tags: Array<{ title: string; sub: string; color: string }>;
  }
> = {
  manufacturing: {
    subcopy:
      "Third-party contract manufacturing across tablets, capsules, oral liquids, external preparations, soaps, and veterinary ranges.",
    primaryLabel: "Third-Party Manufacturing",
    primaryHrefKey: "manufacturing",
    canvasLabel: "Capsule formulation visual",
    canvasHint: "Move pointer to interact",
    tags: [
      { title: "Human", sub: "5 Categories", color: "text-[#0D727D]" },
      { title: "Veterinary", sub: "2 Categories", color: "text-[#3B7FC4]" },
      { title: "B2B", sub: "Own Brand", color: "text-[#0B1F3A]" },
    ],
  },
  franchise: {
    subcopy:
      "Territory-based PCD pharma franchise discussions with verified compositions, documentation support, and responsive coordination.",
    primaryLabel: "PCD Pharma Franchise",
    primaryHrefKey: "franchise",
    canvasLabel: "Distribution network visual",
    canvasHint: "Move pointer to interact",
    tags: [
      { title: "PCD", sub: "Franchise", color: "text-[#0D727D]" },
      { title: "Published", sub: "Product List", color: "text-[#3B7FC4]" },
      { title: "Direct", sub: "Support", color: "text-[#0B1F3A]" },
    ],
  },
};

export function InteractiveHero({
  brand,
  defaultHeadline,
  manufacturingHref,
  franchiseHref,
  productsHref,
}: {
  brand: string;
  /** Server-rendered default H1 node so initial SSR HTML contains the headline immediately. */
  defaultHeadline: ReactNode;
  manufacturingHref: string;
  franchiseHref: string;
  productsHref: string;
}) {
  const [mode, setMode] = useState<HeroMode>("manufacturing");
  const reduced = useReducedMotion();
  const heroRef = useRef<HTMLElement | null>(null);

  const active = PATH_CONTENT[mode];
  const primaryHref = mode === "manufacturing" ? manufacturingHref : franchiseHref;
  const secondaryHref = mode === "manufacturing" ? franchiseHref : manufacturingHref;
  const secondaryLabel =
    mode === "manufacturing" ? "Explore PCD Franchise" : "Explore Manufacturing";

  return (
    <section
      ref={heroRef}
      className="clinical-hero-wash lab-grid-bg relative overflow-x-clip border-b border-[#0B1F3A]/8"
    >
      <div className="section-shell relative grid gap-8 py-10 sm:py-16 lg:grid-cols-[1.06fr_0.94fr] lg:items-center lg:gap-12 lg:py-20">
        {/* Left: Switcher + SSR Headline + Path CTAs + Search */}
        <div>
          <div>
            <p className="site-eyebrow">{brand}</p>
          </div>

          {/* Two-path toggle */}
          <div
            role="tablist"
            aria-label="Choose your partnership path"
            className="mt-4 flex w-full rounded-full border border-[#0B1F3A]/12 bg-white/95 p-1 shadow-sm sm:inline-flex sm:w-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "manufacturing"}
              onClick={() => setMode("manufacturing")}
              className={`min-h-[44px] flex-1 whitespace-nowrap rounded-full px-3 text-xs font-semibold transition-colors sm:flex-none sm:px-5 sm:text-sm ${
                mode === "manufacturing"
                  ? "bg-[#0B1F3A] text-white shadow-sm"
                  : "text-[#42546b] hover:text-[#0B1F3A]"
              }`}
            >
              Manufacture with us
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "franchise"}
              onClick={() => setMode("franchise")}
              className={`min-h-[44px] flex-1 whitespace-nowrap rounded-full px-3 text-xs font-semibold transition-colors sm:flex-none sm:px-5 sm:text-sm ${
                mode === "franchise"
                  ? "bg-[#0B1F3A] text-white shadow-sm"
                  : "text-[#42546b] hover:text-[#0B1F3A]"
              }`}
            >
              Start a PCD franchise
            </button>
          </div>

          {/* Server-rendered default H1; smoothly switches text for franchise mode */}
          {mode === "manufacturing" ? (
            <h1 className="site-heading mt-5 max-w-2xl text-[2rem] leading-[1.12] sm:text-5xl lg:text-[3.2rem]">
              {defaultHeadline}
            </h1>
          ) : (
            <motion.h1
              key="franchise-h1"
              initial={reduced ? { opacity: 1 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reduced ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="site-heading mt-5 max-w-2xl text-[2rem] leading-[1.12] sm:text-5xl lg:text-[3.2rem]"
            >
              Build your territory with 280+ approved molecules.
            </motion.h1>
          )}

          <AnimatePresence mode="wait">
            <motion.p
              key={mode}
              initial={reduced ? { opacity: 1 } : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={{ duration: reduced ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="site-lead mt-4 max-w-xl"
            >
              {active.subcopy}
            </motion.p>
          </AnimatePresence>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Link href={primaryHref} className="site-btn-primary w-full sm:w-auto">
              {active.primaryLabel}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href={secondaryHref} className="site-btn-secondary w-full sm:w-auto">
              {secondaryLabel}
            </Link>
          </div>

          <form
            action={productsHref}
            method="get"
            className="mt-6 flex max-w-md items-center gap-2"
          >
            <label className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#42546b]"
                aria-hidden="true"
              />
              <input
                type="search"
                name="q"
                placeholder="Search molecules..."
                aria-label="Search molecule or product"
                className="h-12 w-full rounded-full border border-[#0B1F3A]/15 bg-white/95 pl-10 pr-4 text-base text-[#0B1F3A] placeholder:text-[#64748b] shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#12919E]"
              />
            </label>
            <button
              type="submit"
              className="inline-flex h-12 shrink-0 items-center justify-center rounded-full bg-[#0D727D] px-5 text-sm font-semibold text-white shadow-sm transition-transform active:scale-95 hover:bg-[#095861]"
            >
              Find
            </button>
          </form>
        </div>

        {/* Right: Single signature interactive canvas visual */}
        <div className="glass-card-strong overflow-hidden p-3 sm:p-4">
          <div className="relative aspect-[16/11] w-full overflow-hidden rounded-[14px] bg-gradient-to-br from-[#eaf4f6] via-[#f6fbfc] to-[#edf3fa]">
            <HeroParticleCanvas mode={mode} containerRef={heroRef} />
            <span className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-[#0D727D] shadow-sm">
              {active.canvasLabel}
            </span>
            <span className="absolute bottom-2.5 right-3 hidden rounded-full bg-white/85 px-2.5 py-0.5 text-[11px] font-medium text-[#42546b] sm:inline-flex">
              {active.canvasHint}
            </span>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            {active.tags.map((tag) => (
              <div key={tag.title} className="rounded-xl bg-[#F5F9FA] px-2 py-2.5">
                <p className={`text-xs font-semibold uppercase tracking-wide ${tag.color}`}>
                  {tag.title}
                </p>
                <p className="mt-0.5 text-xs text-[#42546b]">{tag.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
