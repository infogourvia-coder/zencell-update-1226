"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { CATALOGUE_CATEGORIES, CATALOGUE_CATEGORY_MAP } from "@/lib/catalogue";
import { publicLocalePath } from "@/lib/site-contact";

export type CompactApprovalRow = {
  id: string;
  name: string;
  slug: string | null;
  category: string;
  composition: string;
  strength: string | null;
  form: string | null;
  pack_size: string | null;
  approval_ref: string | null;
  isProduct?: boolean;
};

export function ApprovalsClient({
  rows,
  initialCategory,
  locale,
}: {
  rows: CompactApprovalRow[];
  initialCategory: string;
  locale: "en" | "hi";
}) {
  const isHi = locale === "hi";
  const [category, setCategory] = useState(
    initialCategory && initialCategory !== "all" ? initialCategory : "all"
  );
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (category !== "all" && r.category !== category) return false;
      if (!q) return true;
      return [r.name, r.composition, r.strength, r.form, r.approval_ref, r.pack_size]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [rows, category, query]);

  // Hide columns that are empty across the currently displayed rows.
  const showPackSize = filtered.some((r) => Boolean(r.pack_size && r.pack_size.trim()));
  const showApprovalRef = filtered.some((r) => Boolean(r.approval_ref && r.approval_ref.trim()));

  return (
    <div className="space-y-6">
      {/* Compact category filter pills */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setCategory("all")}
          className={`rounded-full px-3.5 py-2 text-xs font-semibold transition-colors ${
            category === "all"
              ? "bg-[#0B1F3A] text-white"
              : "border border-[#0B1F3A]/15 bg-white text-[#0B1F3A] hover:border-[#12919E]/45"
          }`}
        >
          {isHi ? "सभी" : "All"} ({rows.length})
        </button>
        {CATALOGUE_CATEGORIES.map((c) => {
          const count = rows.filter((r) => r.category === c.slug).length;
          return (
            <button
              key={c.slug}
              type="button"
              onClick={() => setCategory(c.slug)}
              className={`rounded-full px-3.5 py-2 text-xs font-semibold transition-colors ${
                category === c.slug
                  ? "bg-[#0D727D] text-white"
                  : "border border-[#0B1F3A]/15 bg-white text-[#0B1F3A] hover:border-[#12919E]/45"
              }`}
            >
              {c.name} ({count})
            </button>
          );
        })}
      </div>

      {/* Single compact responsive table (no duplicate mobile card list) */}
      <div className="glass-card-strong overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-[#0B1F3A]/8 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="text-sm font-semibold text-[#0B1F3A]">
            {filtered.length} {isHi ? "प्रकाशित प्रविष्टियां" : filtered.length === 1 ? "published entry" : "published entries"}
          </div>
          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#42546b]" aria-hidden="true" />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isHi ? "नाम, कंपोज़िशन या शक्ति खोजें..." : "Search name, composition, strength..."}
              className="rounded-full border-[#0B1F3A]/15 bg-white pl-9"
              aria-label="Search approved list"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#42546b]">
            {isHi
              ? "कोई प्रकाशित प्रविष्टि नहीं मिली। नवीनतम सूची के लिए संपर्क करें।"
              : "No published entries matched. Contact our team for the latest list."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#0B1F3A]/10 bg-white/60 text-xs uppercase tracking-wider text-[#42546b]">
                  <th className="px-4 py-3 font-semibold">Product</th>
                  <th className="px-4 py-3 font-semibold">Category</th>
                  <th className="px-4 py-3 font-semibold">Strength</th>
                  <th className="px-4 py-3 font-semibold">Form</th>
                  {showPackSize ? <th className="px-4 py-3 font-semibold">Pack Size</th> : null}
                  {showApprovalRef ? <th className="px-4 py-3 font-semibold">Approval Ref</th> : null}
                  <th className="px-4 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0B1F3A]/6">
                {filtered.map((row) => {
                  const catLabel = CATALOGUE_CATEGORY_MAP.get(row.category)?.name || row.category;
                  const productHref = row.slug
                    ? publicLocalePath(`/products/${row.category}/${row.slug}`, locale)
                    : null;
                  return (
                    <tr key={row.id} className="transition-colors hover:bg-[#12919E]/[0.04]">
                      <td className="px-4 py-3 max-w-md">
                        {productHref ? (
                          <Link
                            href={productHref}
                            className="font-semibold text-[#0B1F3A] hover:text-[#0D727D] hover:underline"
                          >
                            {row.name}
                          </Link>
                        ) : (
                          <span className="font-semibold text-[#0B1F3A]">{row.name}</span>
                        )}
                        <div className="mt-0.5 line-clamp-1 text-xs text-[#42546b]">
                          {row.composition}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#42546b] whitespace-nowrap">{catLabel}</td>
                      <td className="px-4 py-3 text-xs text-[#42546b] whitespace-nowrap">{row.strength || "—"}</td>
                      <td className="px-4 py-3 text-xs text-[#42546b] whitespace-nowrap">{row.form || "—"}</td>
                      {showPackSize ? (
                        <td className="px-4 py-3 text-xs text-[#42546b] whitespace-nowrap">{row.pack_size || "—"}</td>
                      ) : null}
                      {showApprovalRef ? (
                        <td className="px-4 py-3 font-mono text-xs text-[#42546b] whitespace-nowrap">{row.approval_ref || "—"}</td>
                      ) : null}
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {productHref ? (
                          <Link
                            href={productHref}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D727D] hover:text-[#0B1F3A]"
                          >
                            View <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        ) : (
                          <Link
                            href={publicLocalePath(`/contact?product=${encodeURIComponent(row.name)}`, locale)}
                            className="inline-flex rounded-full bg-[#C94D12] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#a83e0c]"
                          >
                            Get Quote
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
