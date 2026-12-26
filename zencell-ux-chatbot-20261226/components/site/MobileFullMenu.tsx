"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight, Menu, MessageCircle, Phone, Search, X } from "lucide-react";
import { TrackedLink } from "@/components/site/TrackedLink";
import { buildTelHref, buildWhatsAppHref, publicLocalePath } from "@/lib/site-contact";

export type MobileNavItem = {
  href: string;
  label: string;
};

export function MobileFullMenu({
  brand,
  logoUrl,
  isCustomLogo,
  links,
  phone,
  whatsapp,
  ctaLabel,
  locale = "en",
}: {
  brand: string;
  logoUrl: string;
  isCustomLogo: boolean;
  links: MobileNavItem[];
  phone: string;
  whatsapp: string;
  ctaLabel: string;
  locale?: "en" | "hi";
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const reduced = useReducedMotion();
  const open = openPath === pathname;
  const setOpen = (next: boolean) => setOpenPath(next ? pathname : null);

  // Lock background scroll & support Escape key while open
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenPath(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    const target = trimmed
      ? `${publicLocalePath("/products", locale)}?q=${encodeURIComponent(trimmed)}`
      : publicLocalePath("/products", locale);
    setOpen(false);
    router.push(target);
  };

  return (
    <div className="flex items-center gap-2 md:hidden">
      <Link
        href={publicLocalePath("/products", locale)}
        aria-label="Search products"
        className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#12919E]/25 bg-white/95 text-[#0B1F3A] shadow-sm transition-transform active:scale-95"
      >
        <Search className="h-5 w-5" aria-hidden="true" />
      </Link>

      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open menu"
        aria-expanded={open}
        className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#12919E]/25 bg-white/95 text-[#0B1F3A] shadow-sm transition-transform active:scale-95"
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
      </button>

      {typeof document !== "undefined"
        ? createPortal(
            <AnimatePresence>
              {open ? (
                <motion.div
                  key="mobile-full-menu"
                  role="dialog"
                  aria-modal="true"
                  aria-label="Site navigation"
                  initial={reduced ? { opacity: 1 } : { opacity: 0, y: -12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, y: -12 }}
                  transition={{ duration: reduced ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
                  className="site-theme fixed inset-0 z-[100] flex flex-col bg-[#F5F9FA]"
                  style={{
                    paddingTop: "env(safe-area-inset-top)",
                    paddingBottom: "max(1rem, env(safe-area-inset-bottom))",
                  }}
                >
                  {/* Overlay header */}
                  <div className="flex items-center justify-between border-b border-[#0B1F3A]/10 bg-white px-4 py-3">
                    <Link href={publicLocalePath("/", locale)} onClick={() => setOpen(false)} aria-label={`${brand} home`}>
                      {isCustomLogo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={logoUrl} alt={brand} className="h-9 w-auto" />
                      ) : (
                        <Image src="/zencell-logo.png" alt={brand} width={150} height={45} className="h-9 w-auto" />
                      )}
                    </Link>
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      aria-label="Close menu"
                      className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#0B1F3A]/15 bg-white text-[#0B1F3A] transition-transform active:scale-95"
                    >
                      <X className="h-5 w-5" aria-hidden="true" />
                    </button>
                  </div>

                  {/* Easy-to-reach search */}
                  <div className="border-b border-[#0B1F3A]/8 bg-white px-4 py-4">
                    <form onSubmit={handleSearch} className="flex items-center gap-2">
                      <label className="relative flex-1">
                        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#42546b]" aria-hidden="true" />
                        <input
                          type="search"
                          value={query}
                          onChange={(e) => setQuery(e.target.value)}
                          placeholder="Search molecules..."
                          aria-label="Search molecules or products"
                          className="h-12 w-full rounded-full border border-[#0B1F3A]/18 bg-white pl-10 pr-4 text-base text-[#0B1F3A] placeholder:text-[#64748b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#12919E]"
                        />
                      </label>
                      <button
                        type="submit"
                        className="inline-flex h-12 shrink-0 items-center justify-center rounded-full bg-[#0D727D] px-5 text-sm font-semibold text-white transition-transform active:scale-95"
                      >
                        Search
                      </button>
                    </form>
                  </div>

                  {/* Nav links */}
                  <nav className="flex-1 overflow-y-auto px-4 py-2" aria-label="Mobile navigation">
                    {links.map((link) => (
                      <Link
                        key={`${link.href}-${link.label}`}
                        href={link.href}
                        onClick={() => setOpen(false)}
                        className="flex min-h-[52px] items-center justify-between border-b border-[#0B1F3A]/8 px-2 text-base font-medium text-[#0B1F3A] transition-colors active:bg-[#12919E]/10"
                      >
                        <span>{link.label}</span>
                        <ArrowRight className="h-4 w-4 text-[#0D727D]" aria-hidden="true" />
                      </Link>
                    ))}
                  </nav>

                  {/* Quick actions */}
                  <div className="space-y-3 border-t border-[#0B1F3A]/10 bg-white px-4 pt-4">
                    <Link
                      href={publicLocalePath("/contact", locale)}
                      onClick={() => setOpen(false)}
                      className="site-btn-primary w-full"
                    >
                      {ctaLabel}
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <div className="grid grid-cols-2 gap-3">
                      <TrackedLink
                        href={buildWhatsAppHref(whatsapp)}
                        target="_blank"
                        rel="noreferrer"
                        eventName="whatsapp_click"
                        eventParams={{ location: "mobile_menu" }}
                        className="site-btn-teal w-full"
                      >
                        <MessageCircle className="h-4 w-4" aria-hidden="true" />
                        WhatsApp
                      </TrackedLink>
                      <TrackedLink
                        href={buildTelHref(phone)}
                        eventName="call_click"
                        eventParams={{ location: "mobile_menu" }}
                        className="site-btn-secondary w-full"
                      >
                        <Phone className="h-4 w-4" aria-hidden="true" />
                        Call
                      </TrackedLink>
                    </div>
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>,
            document.body
          )
        : null}
    </div>
  );
}
