import type { Metadata } from "next";
import { CheckCircle2 } from "lucide-react";
import { PublicEnquiryForm } from "../components/PublicEnquiryForm";
import { getPublishedPageBySlug, getPublishedSiteSettings } from "@/actions/cms/public";
import { PageSectionsRenderer } from "@/components/cms/PageSectionsRenderer";
import { buildCmsPageMetadata } from "@/lib/cms-page";
import type { CmsLocale } from "@/lib/cms-locale";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return buildCmsPageMetadata("export", locale, {
    title: "Pharma Export Enquiry | ZenCell Healthcare",
    description: "Export enquiries for pharmaceutical products. Share country, product, quantity, and documentation needs.",
  });
}

export default async function ExportPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const loc: CmsLocale = locale === "hi" ? "hi" : "en";
  const [cmsPage, settings] = await Promise.all([
    getPublishedPageBySlug("export").catch(() => null),
    getPublishedSiteSettings().catch(() => null),
  ]);
  if (cmsPage && cmsPage.sections && cmsPage.sections.length > 0) {
    return (
      <div className="bg-background">
        <PageSectionsRenderer sections={cmsPage.sections as any} locale={loc} turnstileSiteKey={settings?.turnstile_site_key} />
      </div>
    );
  }
  return (
    <div className="bg-background">
      <section className="clinical-hero-wash lab-grid-bg border-b border-[#0B1F3A]/8">
        <div className="section-shell section-pad">
          <div className="max-w-4xl">
            <p className="site-eyebrow">Export</p>
            <h1 className="site-heading mt-4 text-4xl font-semibold sm:text-5xl lg:text-6xl">
              Pharmaceutical export support for international buyers.
            </h1>
            <p className="site-lead mt-6 max-w-2xl text-base sm:text-lg">
              Send your export requirement and we will respond with product and documentation discussion based on destination market needs.
            </p>
            <div className="mt-8">
              <a href="#export-enquiry" className="site-btn-primary">Submit export enquiry</a>
            </div>
          </div>
        </div>
      </section>

      <section className="section-shell section-pad">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.05fr]">
          <div>
            <p className="eyebrow">Export support</p>
            <h2 className="display-heading mt-4">Structured communication for international requirements.</h2>
            <p className="lead-copy mt-5">We support buyers and partners with clear enquiry handling, product discussion, and documentation-aware coordination.</p>
            <div className="mt-8 space-y-3">
              {["Product and quantity discussion", "Documentation readiness coordination", "Incoterms and port preference capture", "Importer licence/dossier requirement discussion", "Professional follow-up by the relevant team"].map((t) => (
                <div key={t} className="flex gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
                  <p className="text-sm leading-7 text-muted-foreground">{t}</p>
                </div>
              ))}
            </div>
            <div className="mt-8 surface-card p-6">
              <p className="text-sm font-semibold text-primary">Responsible export communication</p>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">Export supply is subject to product eligibility, destination-country regulations, and required documentation. Information on this page is for business enquiry purposes only.</p>
            </div>
          </div>

          <div id="export-enquiry" className="surface-card h-fit p-6 sm:p-8 lg:sticky lg:top-24">
            <p className="eyebrow">Export enquiry</p>
            <h2 className="mt-3 font-display text-2xl font-semibold text-primary">Share your import/export requirement.</h2>
            <p className="mt-2 mb-6 text-sm leading-7 text-muted-foreground">Provide the details below and we’ll follow up with the appropriate next step.</p>
            <PublicEnquiryForm
              type="EXPORT"
              source="LANDING_PAGE"
              submitLabel="Submit export enquiry"
              turnstileSiteKey={settings?.turnstile_site_key}
              fields={[
                { name: "name", label: "Full name", required: true },
                { name: "company", label: "Company", required: true },
                { name: "mobile", label: "Mobile / WhatsApp", required: true },
                { name: "email", label: "Email", type: "email", required: true },
                { name: "country", label: "Country", required: true },
                { name: "products_interest", label: "Products of interest" },
                { name: "quantity", label: "Quantity" },
                { name: "preferred_incoterms", label: "Preferred Incoterms", placeholder: "FOB / CIF / etc." },
                { name: "preferred_port", label: "Preferred port" },
                { name: "registration_dossier", label: "Registration dossier needed?", booleanSelect: true },
                { name: "importer_licence", label: "Importer licence available?", booleanSelect: true },
                { name: "message", label: "Requirements / message", textarea: true, full: true },
              ]}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
