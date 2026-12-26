import type { Metadata } from "next";
import { CheckCircle2 } from "lucide-react";
import { PublicEnquiryForm } from "../components/PublicEnquiryForm";
import { getPublishedPageBySlug, getPublishedSiteSettings } from "@/actions/cms/public";
import { PageSectionsRenderer } from "@/components/cms/PageSectionsRenderer";
import { buildCmsPageMetadata } from "@/lib/cms-page";
import type { CmsLocale } from "@/lib/cms-locale";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return buildCmsPageMetadata("third-party-manufacturing", locale, {
    title: "Third-Party Pharma Manufacturing | ZenCell Healthcare",
    description: "Contract and third-party pharmaceutical manufacturing support for brand owners.",
  });
}

export default async function ThirdPartyManufacturingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const loc: CmsLocale = locale === "hi" ? "hi" : "en";
  const [cmsPage, settings] = await Promise.all([
    getPublishedPageBySlug("third-party-manufacturing").catch(() => null),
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
            <p className="site-eyebrow">Third-Party Manufacturing</p>
            <h1 className="site-heading mt-4 text-4xl font-semibold sm:text-5xl lg:text-6xl">
              Contract manufacturing support for your pharma brand.
            </h1>
            <p className="site-lead mt-6 max-w-2xl text-base sm:text-lg">
              Share your product, quantity, and packaging requirements. We handle manufacturing enquiries with a professional, compliance-aware process and clear communication.
            </p>
            <div className="mt-8">
              <a href="#manufacturing-enquiry" className="site-btn-primary">Submit manufacturing enquiry</a>
            </div>
          </div>
        </div>
      </section>

      <section className="section-shell section-pad">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.05fr]">
          <div>
            <p className="eyebrow">What we support</p>
            <h2 className="display-heading mt-4">A clear process for manufacturing discussions.</h2>
            <p className="lead-copy mt-5">We work with brand owners and businesses looking for dependable coordination on product requirements, packaging, and next steps.</p>
            <div className="mt-8 space-y-3">
              {["Contract manufacturing for your brand", "Product composition and packaging discussion", "Expected monthly quantity planning", "Sampling and timeline coordination", "Documentation and quality process discussion"].map((t) => (
                <div key={t} className="flex gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
                  <p className="text-sm leading-7 text-muted-foreground">{t}</p>
                </div>
              ))}
            </div>
            <div className="mt-8 grid gap-4 sm:grid-cols-3">
              {[["01", "Share requirement", "Product, quantity, packaging, and timeline."], ["02", "Review feasibility", "We evaluate details and required documentation."], ["03", "Move to next step", "Commercial and process discussion based on fit."]].map(([n, t, d]) => (
                <div key={n} className="surface-card p-5">
                  <p className="text-xs font-semibold tracking-[0.18em] text-accent">{n}</p>
                  <p className="mt-2 text-sm font-semibold text-primary">{t}</p>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{d}</p>
                </div>
              ))}
            </div>
            <div className="mt-8 rounded-xl border border-border/70 bg-muted/30 p-5 text-sm leading-7 text-muted-foreground">
              <p className="font-medium text-primary">Important note</p>
              <p className="mt-2">Manufacturing feasibility, regulatory requirements, and timelines depend on product type, documentation, and applicable laws. Our team will confirm details after reviewing your requirement.</p>
            </div>
          </div>

          <div id="manufacturing-enquiry" className="surface-card h-fit p-6 sm:p-8 lg:sticky lg:top-24">
            <p className="eyebrow">Manufacturing enquiry</p>
            <h2 className="mt-3 font-display text-2xl font-semibold text-primary">Tell us what you want to manufacture.</h2>
            <p className="mt-2 mb-6 text-sm leading-7 text-muted-foreground">Provide your requirement and we’ll respond with the relevant next step.</p>
            <PublicEnquiryForm
              type="BRAND_OWNER"
              source="LANDING_PAGE"
              submitLabel="Submit manufacturing enquiry"
              turnstileSiteKey={settings?.turnstile_site_key}
              fields={[
                { name: "name", label: "Full name", required: true },
                { name: "company", label: "Company / Brand name", required: true },
                { name: "mobile", label: "Mobile", required: true },
                { name: "email", label: "Email", type: "email" },
                { name: "product_category", label: "Product category" },
                { name: "products_interest", label: "Products of interest" },
                { name: "expected_monthly_qty", label: "Expected monthly quantity" },
                { name: "packaging_needs", label: "Packaging needs" },
                { name: "own_brand", label: "Own brand?", booleanSelect: true },
                { name: "samples_needed", label: "Samples needed?", booleanSelect: true },
                { name: "timeline", label: "Timeline", placeholder: "e.g. 30-45 days" },
                { name: "state", label: "State / Location" },
                { name: "message", label: "Requirements / message", textarea: true, full: true },
              ]}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
