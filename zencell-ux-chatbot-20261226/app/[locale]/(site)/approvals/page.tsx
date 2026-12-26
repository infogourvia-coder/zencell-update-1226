import type { Metadata } from "next";
import { Suspense } from "react";
import { getPublishedProducts, getPublishedSiteSettings } from "@/actions/cms/public";
import { ApprovalsClient, type CompactApprovalRow } from "./ApprovalsClient";
import { CertificateCards } from "@/components/site/CertificateCards";
import { SectionHeading } from "@/components/site/SectionHeading";
import { getPublicConfirmedCompanyDetails } from "@/lib/trust-settings";
import type { CmsLocale } from "@/lib/cms-locale";
import { canonicalUrl } from "@/lib/site-contact";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: "Approved Formulations List | ZenCell Healthcare",
    description:
      "Compact searchable list of published formulations across all 7 categories, linking directly to full product pages.",
    alternates: {
      canonical: canonicalUrl("/approvals", locale),
    },
  };
}

export default async function ApprovalsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ category?: string }>;
}) {
  const { locale } = await params;
  const sp = await searchParams;
  const loc: CmsLocale = locale === "hi" ? "hi" : "en";
  const initialCategory = typeof sp.category === "string" ? sp.category : "all";

  const [products, settings] = await Promise.all([
    getPublishedProducts().catch(() => []),
    getPublishedSiteSettings().catch(() => null),
  ]);
  const confirmedDetails = getPublicConfirmedCompanyDetails(settings);
  const rows: CompactApprovalRow[] = products.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    category: p.category_slug || "tablets",
    composition: p.composition || "",
    strength: p.strength,
    form: p.dosage_form,
    pack_size: p.pack_size,
    approval_ref: null,
    isProduct: true,
  }));

  return (
    <div className="bg-[#F5F9FA]">
      <section className="clinical-hero-wash lab-grid-bg border-b border-[#0B1F3A]/8">
        <div className="section-shell py-12 sm:py-16">
          <SectionHeading
            eyebrow={loc === "hi" ? "अनुमोदन सूची" : "Approved formulations"}
            title={loc === "hi" ? "खोज योग्य कॉम्पैक्ट सूची।" : "Compact searchable list."}
            description={
              loc === "hi"
                ? "सभी 7 श्रेणियों में खोजें और सीधे उत्पाद विवरण पृष्ठ खोलें।"
                : "Search published formulations across all 7 categories and open each product page directly."
            }
          />
        </div>
      </section>

      <CertificateCards certificates={confirmedDetails.certificates} />

      <section className="section-shell py-10 sm:py-14">
        <Suspense fallback={<div className="glass-card p-8 text-sm text-[#42546b]">Loading list...</div>}>
          <ApprovalsClient
            rows={rows}
            initialCategory={initialCategory}
            locale={loc}
          />
        </Suspense>
      </section>
    </div>
  );
}
