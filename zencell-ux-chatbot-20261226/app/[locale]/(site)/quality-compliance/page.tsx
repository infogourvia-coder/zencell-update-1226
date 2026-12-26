import type { Metadata } from "next";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { getPublishedPageBySlug, getPublishedSiteSettings } from "@/actions/cms/public";
import { PageSectionsRenderer } from "@/components/cms/PageSectionsRenderer";
import { CertificateCards } from "@/components/site/CertificateCards";
import { PlantPhotoGallery } from "@/components/site/PlantPhotoGallery";
import { getPublicConfirmedCompanyDetails } from "@/lib/trust-settings";
import { buildCmsPageMetadata } from "@/lib/cms-page";
import type { CmsLocale } from "@/lib/cms-locale";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return buildCmsPageMetadata("quality-compliance", locale, {
    title: "Quality & Compliance | ZenCell Healthcare",
    description: "ZenCell Healthcare quality and compliance approach for pharmaceutical partnerships.",
  });
}

const items = [
  ["Quality-first operations", "We prioritize product quality, proper handling, and clear documentation in our business processes."],
  ["Compliance-aware communication", "Product and business information is shared for professional enquiry and partner evaluation."],
  ["Documentation support", "We support partners with relevant business documentation based on product and market requirements."],
  ["Responsible promotion", "Promotional materials and communications are intended for appropriate business and healthcare audiences."],
  ["Partner verification", "Franchise and business enquiries are reviewed before commitments are made."],
  ["Clear next steps", "Requirements, availability, and commercial terms are discussed transparently before confirmation."],
];

export default async function QualityCompliancePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const loc: CmsLocale = locale === "hi" ? "hi" : "en";
  const [cmsPage, settings] = await Promise.all([
    getPublishedPageBySlug("quality-compliance").catch(() => null),
    getPublishedSiteSettings().catch(() => null),
  ]);
  const confirmedDetails = getPublicConfirmedCompanyDetails(settings);
  if (cmsPage && cmsPage.sections && cmsPage.sections.length > 0) {
    return (
      <div className="bg-background">
        <PageSectionsRenderer sections={cmsPage.sections as any} locale={loc} turnstileSiteKey={settings?.turnstile_site_key} />
        <CertificateCards certificates={confirmedDetails.certificates} />
        <PlantPhotoGallery photos={confirmedDetails.gallery} />
      </div>
    );
  }
  return (
    <div className="bg-background">
      <section className="border-b border-border/60 bg-muted/30">
        <div className="section-shell section-pad">
          <div className="max-w-3xl">
            <p className="eyebrow">Quality &amp; Compliance</p>
            <h1 className="display-heading mt-4">Responsible operations. Clear communication.</h1>
            <p className="lead-copy mt-6">
              ZenCell Healthcare is committed to quality-focused operations and responsible business practices. Specific certifications, licences, and product approvals apply by product and market and can be shared during business discussions where appropriate.
            </p>
          </div>
        </div>
      </section>

      <section className="section-shell section-pad">
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {items.map(([t, d]) => (
            <div key={t} className="surface-card p-6">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
                <div>
                  <h2 className="font-display text-xl font-semibold text-primary">{t}</h2>
                  <p className="mt-3 text-sm leading-7 text-muted-foreground">{d}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-10 rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm leading-7 text-amber-950">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
            <p><span className="font-semibold">Important note:</span> Information on this website is for general business enquiry purposes. It is not medical advice and does not replace professional guidance or applicable regulatory requirements.</p>
          </div>
        </div>
      </section>

      <CertificateCards certificates={confirmedDetails.certificates} />
      <PlantPhotoGallery photos={confirmedDetails.gallery} />
    </div>
  );
}
