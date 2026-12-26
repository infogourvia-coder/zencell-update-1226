"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { MessageCircle, Phone } from "lucide-react";
import { TrackedLink } from "@/components/site/TrackedLink";
import { ChatHubPanel } from "@/components/site/ChatHubPanel";
import { trackEvent } from "@/lib/track-event";
import { DEFAULT_PUBLIC_PHONE_DISPLAY, buildTelHref } from "@/lib/site-contact";
import { buildContextualWaUrl, getContextLabelFromRoute } from "@/lib/site-floating";

/**
 * Single unified chat & action control across public pages:
 * - Desktop (sm+): ONE floating "Chat & Enquire" button (zero overlapping bubbles)
 * - Mobile (<sm): single compact sticky bar (WhatsApp | Call | Chat) that auto-hides
 *   when a form input is focused so inputs are never covered.
 */
export function FloatingActions({
  brandName = "ZenCell Healthcare",
  phone,
  whatsapp,
  quoteLabel = "Chat",
  turnstileSiteKey,
  locale = "en",
}: {
  brandName?: string;
  phone?: string;
  whatsapp: string;
  quoteLabel?: string;
  turnstileSiteKey?: string | null;
  locale?: "en" | "hi";
}) {
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();
  const [open, setOpen] = useState(false);
  const [fieldFocused, setFieldFocused] = useState(false);

  const isHi = locale === "hi";
  const categoryParam = searchParams.get("category");
  const contextLabel = getContextLabelFromRoute(pathname, categoryParam);
  const waUrl = buildContextualWaUrl({
    phone: whatsapp,
    brandName,
    pathname,
    categoryParam,
    locale,
  });
  const displayPhone = phone || DEFAULT_PUBLIC_PHONE_DISPLAY;
  const telHref = buildTelHref(displayPhone);

  useEffect(() => {
    const isFormEl = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
    };
    const onFocusIn = (e: FocusEvent) => {
      if (isFormEl(e.target)) setFieldFocused(true);
    };
    const onFocusOut = (e: FocusEvent) => {
      if (!isFormEl(e.relatedTarget)) setFieldFocused(false);
    };
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  const openHub = () => {
    trackEvent("quote_click", { location: "chat_button", context: contextLabel || "general" });
    setOpen(true);
  };

  return (
    <>
      <nav
        aria-label="Quick contact actions"
        className={`fixed inset-x-0 bottom-0 z-40 border-t border-[#0B1F3A]/10 bg-[#F5F9FA]/96 px-3 pt-2 shadow-[0_-8px_24px_rgba(11,31,58,0.08)] backdrop-blur-md transition-transform duration-200 sm:inset-x-auto sm:bottom-6 sm:right-6 sm:translate-y-0 sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none sm:backdrop-blur-none ${
          fieldFocused ? "translate-y-full pointer-events-none sm:pointer-events-auto" : "translate-y-0"
        }`}
        style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}
      >
        {/* Mobile: single 3-action bar */}
        <div className="mx-auto grid max-w-md grid-cols-3 gap-2 sm:hidden">
          <TrackedLink
            href={waUrl}
            target="_blank"
            rel="noreferrer"
            eventName="whatsapp_click"
            eventParams={{ location: "sticky_bar", context: contextLabel || "general" }}
            aria-label={isHi ? "WhatsApp पर चैट करें" : "Chat on WhatsApp"}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-[#0D727D] px-3 text-sm font-semibold text-white shadow-sm transition-transform active:scale-95"
          >
            <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>WhatsApp</span>
          </TrackedLink>

          <TrackedLink
            href={telHref}
            eventName="call_click"
            eventParams={{ location: "sticky_bar", context: contextLabel || "general" }}
            aria-label={isHi ? "कॉल करें" : "Call ZenCell Healthcare"}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-[#0B1F3A]/15 bg-white px-3 text-sm font-semibold text-[#0B1F3A] shadow-sm transition-transform active:scale-95"
          >
            <Phone className="h-4 w-4 shrink-0 text-[#0D727D]" aria-hidden="true" />
            <span>{isHi ? "कॉल" : "Call"}</span>
          </TrackedLink>

          <button
            type="button"
            onClick={openHub}
            aria-label={isHi ? "चैट और पूछताछ" : "Open chat and enquiry"}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-[#C94D12] px-3 text-sm font-semibold text-white shadow-sm transition-transform active:scale-95"
          >
            <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{isHi ? "चैट" : quoteLabel}</span>
          </button>
        </div>

        {/* Desktop: ONE single unified chat button */}
        <button
          type="button"
          onClick={openHub}
          aria-label={isHi ? "चैट और पूछताछ खोलें" : "Open chat and enquiry"}
          className="hidden min-h-[52px] items-center gap-2.5 rounded-full bg-[#0B1F3A] px-5 text-sm font-semibold text-white shadow-[0_12px_28px_rgba(11,31,58,0.28)] transition-transform hover:-translate-y-0.5 hover:bg-[#0D727D] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#12919E] focus-visible:ring-offset-2 sm:inline-flex"
        >
          <MessageCircle className="h-5 w-5 text-[#58c4ce]" aria-hidden="true" />
          <span>{isHi ? "चैट और पूछताछ" : "Chat & Enquire"}</span>
        </button>
      </nav>

      <ChatHubPanel
        open={open}
        onOpenChange={setOpen}
        phone={displayPhone}
        whatsapp={whatsapp}
        defaultProduct={contextLabel || undefined}
        turnstileSiteKey={turnstileSiteKey}
      />
    </>
  );
}
