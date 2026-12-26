"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, FileSearch, Pill, FlaskConical, Droplets, PawPrint } from "lucide-react";

export type ApprovalPreviewCategory = "tablet" | "capsule" | "ointment" | "veterinary";

export type ApprovalPreviewRow = {
  id: string;
  category: string;
  composition: string;
  strength?: string | null;
  form?: string | null;
  approval_ref?: string | null;
  status?: string | null;
};

const CATEGORIES: Array<{
  key: ApprovalPreviewCategory;
  label: string;
  labelHi: string;
  icon: typeof Pill;
}> = [
  { key: "tablet", label: "Tablets", labelHi: "टैबलेट्स", icon: Pill },
  { key: "capsule", label: "Capsules", labelHi: "कैप्सूल्स", icon: FlaskConical },
  { key: "ointment", label: "Ointments", labelHi: "ऑइंटमेंट्स", icon: Droplets },
  { key: "veterinary", label: "Veterinary", labelHi: "वेटरनरी", icon: PawPrint },
];

export function ApprovalPreviewCard({
  rows = [],
  locale = "en",
}: {
  rows?: ApprovalPreviewRow[];
  locale?: "en" | "hi";
}) {
  const [active, setActive] = useState<ApprovalPreviewCategory>("tablet");
  const isHi = locale === "hi";
  const prefix = isHi ? "/hi" : "";

  const filtered = rows.filter(
    (r) => (r.category || "").toLowerCase() === active
  );

  return (
    <div className="glass-card-strong overflow-hidden">
      {/* Category filter bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#0B1F3A]/8 px-5 py-4 sm:px-6">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Approval categories">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const selected = active === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActive(cat.key)}
                className={[
                  "inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-all sm:text-sm",
                  selected
                    ? "bg-[#0D727D] text-white shadow-sm"
                    : "border border-[#0B1F3A]/10 bg-white/80 text-[#0B1F3A] hover:border-[#12919E]/40 hover:text-[#0D727D]",
                ].join(" ")}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {isHi ? cat.labelHi : cat.label}
              </button>
            );
          })}
        </div>

        <Link
          href={`${prefix}/approvals?category=${active}`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0D727D] hover:text-[#0B1F3A]"
        >
          {isHi ? "पूरी सूची देखें" : "Open full list"}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      {/* Preview content */}
      <div className="p-5 sm:p-6">
        {filtered.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#0B1F3A]/10 text-xs uppercase tracking-wider text-[#42546b]">
                  <th className="pb-3 pr-4 font-semibold">Composition</th>
                  <th className="pb-3 pr-4 font-semibold">Strength</th>
                  <th className="pb-3 pr-4 font-semibold">Form</th>
                  <th className="pb-3 pr-4 font-semibold">Reference</th>
                  <th className="pb-3 text-right font-semibold">Quote</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#0B1F3A]/6">
                {filtered.slice(0, 5).map((row) => (
                  <tr key={row.id} className="transition-colors hover:bg-[#12919E]/[0.04]">
                    <td className="py-3 pr-4 font-medium text-[#0B1F3A]">{row.composition}</td>
                    <td className="py-3 pr-4 text-[#42546b]">{row.strength || "—"}</td>
                    <td className="py-3 pr-4 text-[#42546b]">{row.form || "—"}</td>
                    <td className="py-3 pr-4 text-xs text-[#42546b]">{row.approval_ref || "—"}</td>
                    <td className="py-3 text-right">
                      <Link
                        href={`${prefix}/contact?product=${encodeURIComponent(row.composition)}`}
                        className="inline-flex rounded-full bg-[#C94D12] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#a83e0c]"
                      >
                        Get Quote
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#12919E]/25 bg-[#F5F9FA]/80 px-6 py-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#0D727D] shadow-sm ring-1 ring-[#12919E]/15">
              <FileSearch className="h-6 w-6" aria-hidden="true" />
            </div>
            <p className="mt-4 text-base font-semibold text-[#0B1F3A]">
              {isHi ? "अनुरोध पर सूची उपलब्ध" : "List on request"}
            </p>
            <p className="mt-1.5 max-w-md text-sm leading-6 text-[#42546b]">
              {isHi
                ? "इस श्रेणी के लिए सत्यापित और प्रकाशित अनुमोदन सूची अनुरोध पर साझा की जाती है।"
                : "Verified approval entries for this category are shared on request once published by our team."}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Link href={`${prefix}/contact?type=BRAND_OWNER`} className="site-btn-primary">
                {isHi ? "सूची का अनुरोध करें" : "Request approval list"}
              </Link>
              <Link href={`${prefix}/approvals?category=${active}`} className="site-btn-secondary">
                {isHi ? "श्रेणी खोलें" : "Explore category"}
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
