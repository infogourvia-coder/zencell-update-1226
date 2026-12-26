"use client";

import Link from "next/link";
import { MessageCircle, Phone, FileText } from "lucide-react";
import { TrackedLink } from "@/components/site/TrackedLink";
import { buildTelHref, buildWhatsAppHref } from "@/lib/site-contact";
import { cn } from "@/lib/utils";

export function StickyCta({
  phone,
  whatsapp,
  ctaLabel = "Enquire Now",
  className,
}: {
  phone: string;
  whatsapp: string;
  ctaLabel?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/90 bg-[#fbfaf7]/96 p-2 shadow-[0_-8px_24px_rgba(11,34,64,0.08)] backdrop-blur sm:inset-x-auto sm:bottom-5 sm:right-5 sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none sm:backdrop-blur-none",
        className
      )}
    >
      <div className="mx-auto flex max-w-lg items-center gap-2 sm:max-w-none sm:flex-col sm:items-stretch">
        <TrackedLink
          href={buildWhatsAppHref(whatsapp)}
          target="_blank"
          rel="noreferrer"
          eventName="whatsapp_click"
          eventParams={{ location: "sticky_cta" }}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-md bg-[#1f6a4a] px-3 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#19573d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] sm:flex-none sm:px-4"
        >
          <MessageCircle className="h-4 w-4" />
          <span>WhatsApp</span>
        </TrackedLink>
        <TrackedLink
          href={buildTelHref(phone)}
          eventName="call_click"
          eventParams={{ location: "sticky_cta" }}
          className="inline-flex items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-3 text-sm font-semibold text-[#0b2240] shadow-sm transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] sm:flex-none sm:px-4"
        >
          <Phone className="h-4 w-4" />
          <span className="hidden sm:inline">Call</span>
        </TrackedLink>
        <Link
          href="/contact"
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-md bg-orange-500 px-3 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-orange-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--ring))] sm:flex-none sm:px-4"
        >
          <FileText className="h-4 w-4" />
          <span className="truncate">{ctaLabel}</span>
        </Link>
      </div>
    </div>
  );
}
