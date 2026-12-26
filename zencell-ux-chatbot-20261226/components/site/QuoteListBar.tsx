"use client";

import { useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ClipboardList, MessageCircle, Trash2, X } from "lucide-react";
import { useQuoteList } from "@/components/site/QuoteListContext";
import { PublicEnquiryForm } from "@/app/[locale]/(site)/components/PublicEnquiryForm";
import { TrackedLink } from "@/components/site/TrackedLink";
import { DEFAULT_PUBLIC_PHONE_DISPLAY, buildWhatsAppHref } from "@/lib/site-contact";

export function QuoteListBar({
  whatsappNumber,
  turnstileSiteKey,
}: {
  whatsappNumber?: string | null;
  turnstileSiteKey?: string | null;
}) {
  const { items, count, summary, removeItem, clearList } = useQuoteList();
  const [open, setOpen] = useState(false);

  if (count === 0) return null;

  const waHref = buildWhatsAppHref(
    whatsappNumber || DEFAULT_PUBLIC_PHONE_DISPLAY,
    `Hello Zencell Healthcare,\n\n${summary}`
  );

  return (
    <>
      <div className="glass-card-strong flex flex-col gap-3 border border-[#0D727D]/30 bg-[#eef6f8]/95 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0D727D] text-white">
            <ClipboardList className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-semibold text-[#0B1F3A]">
              {count} product{count === 1 ? "" : "s"} in quote list
            </p>
            <p className="text-xs text-[#42546b]">
              Send all selected formulations together in one enquiry.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={clearList}
            className="site-btn-secondary !px-4 !text-xs"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="site-btn-primary !px-5 !text-sm"
          >
            Send Quote ({count})
          </button>
        </div>
      </div>

      <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[#0B1F3A]/45 backdrop-blur-[2px]" />
          <DialogPrimitive.Content
            className="site-theme fixed inset-y-0 right-0 z-50 flex w-full max-w-lg flex-col bg-[#F5F9FA] shadow-2xl focus:outline-none"
            style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
          >
            <div className="flex items-center justify-between border-b border-[#0B1F3A]/10 bg-white px-5 py-4">
              <div>
                <DialogPrimitive.Title className="text-lg font-semibold text-[#0B1F3A]">
                  Quote list ({count})
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="text-sm text-[#42546b]">
                  Review selected products and submit your enquiry.
                </DialogPrimitive.Description>
              </div>
              <DialogPrimitive.Close
                aria-label="Close quote list"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#0B1F3A]/15 bg-white text-[#0B1F3A] hover:bg-slate-50"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </DialogPrimitive.Close>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
              <div className="rounded-2xl border border-[#0B1F3A]/10 bg-white p-4">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#0D727D]">
                    Selected products
                  </p>
                  <button
                    type="button"
                    onClick={clearList}
                    className="text-xs font-semibold text-[#42546b] hover:text-red-600"
                  >
                    Clear all
                  </button>
                </div>
                <ul className="divide-y divide-[#0B1F3A]/8">
                  {items.map((item) => (
                    <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#0B1F3A]">
                          {item.name}
                        </p>
                        <p className="truncate text-xs text-[#42546b]">
                          {[item.code, item.strength, item.dosageForm].filter(Boolean).join(" · ") || "Formulation"}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        aria-label={`Remove ${item.name}`}
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#42546b] hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-[#0B1F3A]/10 bg-white p-4 sm:p-5">
                <PublicEnquiryForm
                  key={`${count}-${summary.length}`}
                  type="PCD_FRANCHISE"
                  source="WEBSITE"
                  compact
                  submitLabel="Send quote enquiry"
                  turnstileSiteKey={turnstileSiteKey}
                  defaultValues={{
                    products_interest: items.map((i) => i.name).join(", "),
                    message: summary,
                  }}
                  fields={[
                    { name: "name", label: "Full name", required: true, placeholder: "Your name" },
                    { name: "mobile", label: "Mobile number", required: true, placeholder: "+91..." },
                    { name: "state", label: "State", placeholder: "Your state" },
                    { name: "message", label: "Selected products summary", textarea: true, full: true },
                    { name: "email", label: "Email", type: "email", optional: true, placeholder: "you@company.com" },
                  ]}
                />
              </div>

              <TrackedLink
                href={waHref}
                target="_blank"
                rel="noreferrer"
                eventName="whatsapp_click"
                eventParams={{ location: "quote_list_drawer", count }}
                className="site-btn-teal w-full"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                Send quote list on WhatsApp
              </TrackedLink>
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </>
  );
}
