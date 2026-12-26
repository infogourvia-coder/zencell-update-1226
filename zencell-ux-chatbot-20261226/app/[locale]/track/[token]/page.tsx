import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import "../../(site)/site-theme.css";
import { prismadb } from "@/lib/prisma";
import {
  CUSTOMER_VISIBLE_STATUS_LABELS,
  ENQUIRY_TYPE_LABELS,
  type CustomerVisibleStatus,
  type EnquiryType,
} from "@/lib/enquiries";

export const metadata: Metadata = {
  title: "Track your enquiry | ZenCell Healthcare",
  robots: { index: false, follow: false },
};

const STEPS: CustomerVisibleStatus[] = [
  "RECEIVED",
  "UNDER_REVIEW",
  "QUOTATION_AGREEMENT",
  "CLOSED",
];

function stepIndex(status: CustomerVisibleStatus) {
  const idx = STEPS.indexOf(status);
  return idx >= 0 ? idx : 0;
}

export default async function TrackEnquiryPage({
  params,
}: {
  params: Promise<{ locale: string; token: string }>;
}) {
  const { token } = await params;
  if (!token || token.length < 10) notFound();

  const enquiry = await prismadb.crm_Enquiries.findUnique({
    where: { tracking_token: token },
    select: {
      ref_id: true,
      type: true,
      customer_visible_status: true,
      customer_visible_message: true,
      updatedAt: true,
      createdAt: true,
    },
  });
  if (!enquiry) notFound();

  const status = (enquiry.customer_visible_status as CustomerVisibleStatus) ?? "RECEIVED";
  const current = stepIndex(status);
  const typeLabel = ENQUIRY_TYPE_LABELS[enquiry.type as EnquiryType] ?? enquiry.type;
  const updated = new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
  }).format(enquiry.updatedAt ?? enquiry.createdAt);

  return (
    <main className="site-theme clinical-hero-wash lab-grid-bg min-h-screen overflow-x-hidden">
      <div className="mx-auto max-w-2xl px-4 py-12 sm:py-16">
        <header className="mb-8">
          <p className="site-eyebrow">ZenCell Healthcare</p>
          <h1 className="site-heading mt-3 text-3xl sm:text-4xl">
            Track your enquiry
          </h1>
          <p className="mt-2 text-sm text-[#42546b]">
            Reference <span className="font-mono font-semibold text-[#0B1F3A]">{enquiry.ref_id}</span>
            {" · "}
            {typeLabel}
          </p>
        </header>

        <section className="glass-card-strong p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4 border-b border-[#0B1F3A]/8 pb-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#42546b]">
                Current status
              </p>
              <p className="mt-1 text-xl font-semibold text-[#0B1F3A]">
                {CUSTOMER_VISIBLE_STATUS_LABELS[status]}
              </p>
            </div>
            <p className="text-right text-xs text-[#42546b]">
              Last update
              <br />
              <span className="font-semibold text-[#0B1F3A]">{updated}</span>
            </p>
          </div>

          {enquiry.customer_visible_message ? (
            <p className="mt-4 rounded-xl border border-[#12919E]/18 bg-[#eef6f8] px-4 py-3 text-sm text-[#0B1F3A]/85">
              {enquiry.customer_visible_message}
            </p>
          ) : null}

          <ol className="mt-6 space-y-4">
            {STEPS.map((step, i) => {
              const done = i <= current;
              const active = i === current;
              return (
                <li key={step} className="flex gap-3">
                  <span
                    className={[
                      "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
                      done
                        ? "border-[#0D727D] bg-[#0D727D] text-white"
                        : "border-[#0B1F3A]/15 bg-white text-[#42546b]",
                    ].join(" ")}
                    aria-hidden="true"
                  >
                    {done ? "✓" : i + 1}
                  </span>
                  <div className="min-w-0">
                    <p
                      className={[
                        "text-sm font-medium",
                        active ? "text-[#0B1F3A]" : done ? "text-[#0B1F3A]/80" : "text-[#42546b]/70",
                      ].join(" ")}
                    >
                      {CUSTOMER_VISIBLE_STATUS_LABELS[step]}
                    </p>
                    {active ? (
                      <p className="text-xs font-medium text-[#0D727D]">Current stage</p>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link href="/contact" className="site-btn-primary">
            Contact our team
          </Link>
          <Link href="/" className="site-btn-secondary">
            Visit ZenCell Healthcare
          </Link>
        </div>

        <p className="mt-8 text-xs text-[#42546b]">
          This page shows public status information only. For detailed updates, please contact our team.
        </p>
      </div>
    </main>
  );
}
