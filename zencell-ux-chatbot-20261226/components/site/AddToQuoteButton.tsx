"use client";

import { Check, Plus } from "lucide-react";
import { useQuoteList } from "@/components/site/QuoteListContext";
import { trackEvent } from "@/lib/track-event";
import type { QuoteItem } from "@/lib/quote-list";

export function AddToQuoteButton({
  item,
  variant = "card",
}: {
  item: QuoteItem;
  variant?: "card" | "detail";
}) {
  const { hasItem, toggleItem } = useQuoteList();
  const added = hasItem(item.id);

  const onClick = () => {
    toggleItem(item);
    if (!added) {
      trackEvent("quote_click", {
        location: variant === "detail" ? "product_detail_list" : "product_card_list",
        product: item.code || item.name,
      });
    }
  };

  if (variant === "detail") {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={added}
        className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border px-5 text-sm font-semibold transition-colors active:scale-95 ${
          added
            ? "border-[#0D727D] bg-[#eef6f8] text-[#0D727D]"
            : "border-[#0B1F3A]/20 bg-white text-[#0B1F3A] hover:border-[#0D727D] hover:text-[#0D727D]"
        }`}
      >
        {added ? <Check className="h-4 w-4" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
        {added ? "In quote list" : "Add to quote list"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={added}
      className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors active:scale-95 ${
        added
          ? "bg-[#0D727D] text-white"
          : "bg-[#C94D12] text-white hover:bg-[#a83e0c]"
      }`}
    >
      {added ? <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      <span>{added ? "Added" : "Add to quote"}</span>
    </button>
  );
}
