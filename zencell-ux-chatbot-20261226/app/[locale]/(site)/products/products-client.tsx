"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProductCard } from "@/components/site/ProductCard";
import { QuoteListBar } from "@/components/site/QuoteListBar";
import { CATALOGUE_CATEGORIES } from "@/lib/catalogue";
import { extractUniqueDosageForms, filterPublishedProducts } from "@/lib/quote-list";
import type { PublicProductListItem } from "@/actions/cms/public";

const PAGE_SIZE = 24;

export function ProductsClient({
  products,
  fixedCategory,
  locale = "en",
  whatsappNumber,
  turnstileSiteKey,
}: {
  products: PublicProductListItem[];
  fixedCategory?: string;
  locale?: "en" | "hi";
  whatsappNumber?: string | null;
  turnstileSiteKey?: string | null;
}) {
  const searchParams = useSearchParams();
  const initialQuery = searchParams?.get("q") ?? "";
  const [q, setQ] = useState(initialQuery);
  const [cat, setCat] = useState(fixedCategory || "all");
  const [dosageForm, setDosageForm] = useState("all");
  const [page, setPage] = useState(1);

  const dosageForms = useMemo(() => extractUniqueDosageForms(products), [products]);

  const filtered = useMemo(
    () =>
      filterPublishedProducts(products, {
        q,
        category: fixedCategory || cat,
        dosageForm,
      }),
    [products, q, cat, fixedCategory, dosageForm]
  );

  const hasFilters = Boolean(q.trim()) || (!fixedCategory && cat !== "all") || dosageForm !== "all";
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const clearFilters = () => {
    setQ("");
    if (!fixedCategory) setCat("all");
    setDosageForm("all");
    setPage(1);
  };

  return (
    <div className="space-y-6">
      {/* Quote list summary bar + drawer */}
      <QuoteListBar whatsappNumber={whatsappNumber} turnstileSiteKey={turnstileSiteKey} />

      {/* Search + category + dosage form filters */}
      <div className="glass-card flex flex-col gap-3 border border-[#0B1F3A]/10 p-4 lg:flex-row lg:items-center lg:justify-between lg:p-5">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <label className="relative block w-full sm:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#42546b]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, composition, or strength..."
              className="flex h-12 w-full rounded-full border border-[#0B1F3A]/15 bg-white pl-10 pr-4 text-base text-[#0B1F3A] placeholder:text-[#64748b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#12919E]"
              aria-label="Search products by name or composition"
            />
          </label>

          {!fixedCategory ? (
            <select
              value={cat}
              onChange={(e) => {
                setCat(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by category"
              className="h-12 w-full rounded-full border border-[#0B1F3A]/15 bg-white px-4 text-base text-[#0B1F3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#12919E] sm:w-auto sm:text-sm"
            >
              <option value="all">All categories</option>
              {CATALOGUE_CATEGORIES.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          ) : null}

          {dosageForms.length > 0 ? (
            <select
              value={dosageForm}
              onChange={(e) => {
                setDosageForm(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by dosage form"
              className="h-12 w-full rounded-full border border-[#0B1F3A]/15 bg-white px-4 text-base text-[#0B1F3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#12919E] sm:w-auto sm:text-sm"
            >
              <option value="all">All dosage forms</option>
              {dosageForms.map((df) => (
                <option key={df} value={df}>
                  {df}
                </option>
              ))}
            </select>
          ) : null}

          {hasFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-[#0B1F3A]/15 bg-white px-4 text-sm font-medium text-[#42546b] hover:text-[#0B1F3A]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Clear filters
            </button>
          ) : null}
        </div>
        <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[#42546b]">
          {filtered.length} product{filtered.length === 1 ? "" : "s"}
        </div>
      </div>

      {pageItems.length > 0 ? (
        <>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {pageItems.map((p) => (
              <ProductCard key={p.id} product={p} locale={locale} />
            ))}
          </div>

          {totalPages > 1 ? (
            <div className="flex items-center justify-between gap-4 border-t border-[#0B1F3A]/10 pt-6 text-sm text-[#42546b]">
              <span>
                Page <strong className="text-[#0B1F3A]">{safePage}</strong> of {totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="min-h-[44px] px-4"
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="min-h-[44px] px-4"
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </>
      ) : products.length > 0 ? (
        <div className="glass-card border border-[#0B1F3A]/10 p-8 text-sm text-[#42546b]">
          No published products match your search. Try a different keyword, category, or dosage form.
        </div>
      ) : null}
    </div>
  );
}
