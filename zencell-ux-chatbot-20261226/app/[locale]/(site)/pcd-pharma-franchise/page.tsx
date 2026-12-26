import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { PublicEnquiryForm } from "../components/PublicEnquiryForm";
import { getPublishedFaqs, getPublishedPageBySlug, getPublishedSiteSettings } from "@/actions/cms/public";
import { listPcdStates } from "@/lib/pcd-states";
import { TerritoryCheck } from "./territory-check";
import { CatalogueGateDialog } from "@/components/site/CatalogueGateDialog";
import { PageSectionsRenderer } from "@/components/cms/PageSectionsRenderer";
import { buildCmsPageMetadata } from "@/lib/cms-page";
import { pickLocalizedText, type CmsLocale } from "@/lib/cms-locale";
import { publicLocalePath } from "@/lib/site-contact";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return buildCmsPageMetadata("pcd-pharma-franchise", locale, {
    title: "PCD Pharma Franchise | ZenCell Healthcare",
    description: "Partner with ZenCell Healthcare for PCD pharma franchise opportunities with quality-focused products and professional support.",
  });
}

export default async function PcdFranchisePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const loc: CmsLocale = locale === "hi" ? "hi" : "en";
  const [cmsPage, faqs, settings] = await Promise.all([
    getPublishedPageBySlug("pcd-pharma-franchise").catch(() => null),
    getPublishedFaqs("pcd-pharma-franchise").catch(() => []),
    getPublishedSiteSettings().catch(() => null),
  ]);
  if (cmsPage && cmsPage.sections && cmsPage.sections.length > 0) {
    return (
      <div className="bg-background">
        <PageSectionsRenderer sections={cmsPage.sections as any} locale={loc} turnstileSiteKey={settings?.turnstile_site_key} />
      </div>
    );
  }
  const states = listPcdStates();

  return (
    <div className="bg-background">
      <section className="clinical-hero-wash lab-grid-bg border-b border-[#0B1F3A]/8">
        <div className="section-shell section-pad">
          <div className="max-w-4xl">
            <p className="site-eyebrow">PCD Pharma Franchise</p>
            <h1 className="site-heading mt-4 text-4xl font-semibold sm:text-5xl lg:text-6xl">
              Build your pharma business with a trusted franchise partner.
            </h1>
            <p className="site-lead mt-6 max-w-2xl text-base sm:text-lg">
              ZenCell Healthcare offers PCD pharma franchise opportunities with quality-focused products, responsive communication, and practical support for territory-based business growth.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#pcd-enquiry" className="site-btn-primary">Request franchise details</a>
              {settings?.catalogue_url ? (
                <CatalogueGateDialog
                  catalogueUrl={settings.catalogue_url}
                  turnstileSiteKey={settings.turnstile_site_key}
                  location="pcd_hero"
                  triggerLabel="Download Product Catalogue"
                  triggerClassName="site-btn-secondary"
                />
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <section className="section-shell section-pad">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.05fr]">
          <div className="space-y-10">
            <div>
              <p className="eyebrow">Why partner with ZenCell</p>
              <h2 className="display-heading mt-4">A franchise model built on clarity and follow-through.</h2>
              <div className="mt-6 space-y-3">
                {["Quality-focused product range for professional business discussion", "Territory-based franchise conversations based on availability", "Promotional and product information support", "Professional order and enquiry handling", "Clear communication and documentation-aware coordination"].map((t) => (
                  <div key={t} className="flex gap-3">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
                    <p className="text-sm leading-7 text-muted-foreground">{t}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="surface-card p-6 sm:p-7">
              <p className="eyebrow">Territory check</p>
              <h3 className="mt-3 font-display text-2xl font-semibold text-primary">Check district availability</h3>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">See whether a district is already assigned or open for discussion. Final availability is confirmed by our team.</p>
              <div className="mt-5"><TerritoryCheck /></div>
            </div>

            {faqs.length > 0 && (
              <div>
                <p className="eyebrow">FAQs</p>
                <h2 className="mt-3 font-display text-2xl font-semibold text-primary">Common questions</h2>
                <div className="mt-5 space-y-3">
                  {faqs.map((f) => {
                    const q = pickLocalizedText(f.question_en, f.question_hi, loc);
                    const a = pickLocalizedText(f.answer_en, f.answer_hi, loc);
                    return (
                      <details key={f.id} className="surface-card group p-5">
                        <summary className="cursor-pointer list-none pr-6 text-sm font-semibold text-primary [&::-webkit-details-marker]:hidden">{q}</summary>
                        <div className="mt-3 whitespace-pre-line text-sm leading-7 text-muted-foreground">{a}</div>
                      </details>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <p className="eyebrow">Coverage</p>
              <h2 className="mt-3 font-display text-2xl font-semibold text-primary">PCD franchise by state</h2>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">Explore PCD pharma franchise opportunities by location.</p>
              <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2">
                {states.map((s) => (
                  <Link key={s.slug} href={publicLocalePath(`/pcd-pharma-franchise/${s.slug}`, loc)} className="inline-flex items-center gap-1 text-sm text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-accent">
                    {s.name} <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </Link>
                ))}
              </div>
            </div>

            <p className="text-xs leading-6 text-muted-foreground">Product promotion is intended for healthcare professionals and business partners. Availability and approvals are subject to applicable regulations.</p>
          </div>

          <div id="pcd-enquiry" className="surface-card h-fit p-6 sm:p-8 lg:sticky lg:top-24">
            <p className="eyebrow">Franchise enquiry</p>
            <h2 className="mt-3 font-display text-2xl font-semibold text-primary">Request franchise details</h2>
            <p className="mt-2 mb-6 text-sm leading-7 text-muted-foreground">Share your details and our team will contact you for a territory and product discussion.</p>
            <PublicEnquiryForm
              type="PCD_FRANCHISE"
              source="LANDING_PAGE"
              submitLabel="Request franchise details"
              turnstileSiteKey={settings?.turnstile_site_key}
              fields={[
                { name: "name", label: "Full name", required: true },
                { name: "firm_name", label: "Firm name" },
                { name: "mobile", label: "Mobile", required: true, placeholder: "+91..." },
                { name: "email", label: "Email", type: "email" },
                { name: "state", label: "State", required: true },
                { name: "district", label: "District", required: true },
                { name: "pincode", label: "Pincode" },
                { name: "territory_wanted", label: "Territory wanted" },
                { name: "current_business", label: "Current business" },
                { name: "years_experience", label: "Years of experience" },
                { name: "drug_license_no", label: "Drug license no." },
                { name: "gstin", label: "GSTIN" },
                { name: "message", label: "Message", textarea: true, full: true },
              ]}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
