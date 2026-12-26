import type { Metadata } from "next";
import { getPublishedPageBySlug, getPublishedSiteSettings } from "@/actions/cms/public";
import { PageSectionsRenderer } from "@/components/cms/PageSectionsRenderer";
import { buildCmsPageMetadata } from "@/lib/cms-page";
import type { CmsLocale } from "@/lib/cms-locale";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return buildCmsPageMetadata("terms", locale, {
    title: "Terms | ZenCell Healthcare",
    description: "Terms governing use of this website and business enquiry communication.",
  });
}

export default async function TermsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const loc: CmsLocale = locale === "hi" ? "hi" : "en";
  const [cmsPage, settings] = await Promise.all([
    getPublishedPageBySlug("terms").catch(() => null),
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
      <section className="border-b border-border/60 bg-muted/30">
        <div className="section-shell section-pad max-w-4xl">
          <p className="eyebrow">Legal</p>
          <h1 className="display-heading mt-4">Terms</h1>
          <p className="lead-copy mt-5 max-w-2xl">Terms governing use of this website and business enquiry communication.</p>
        </div>
      </section>
      <section className="section-shell py-12 sm:py-16">
        <div className="surface-card max-w-4xl p-6 sm:p-8">
          <div className="space-y-5 text-sm leading-7 text-muted-foreground sm:text-base">
            <p>This website is provided for business information and enquiry purposes. Product availability, pricing, franchise availability, manufacturing feasibility, and export terms are subject to confirmation, documentation, and applicable laws.</p>
            <p>Submitting an enquiry does not create a binding agreement. Any business relationship is subject to written confirmation and required approvals.</p>
            <p>ZenCell Healthcare may update website content, product information, and these terms without prior notice.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
