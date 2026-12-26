import type { Metadata } from "next";
import { getPublishedPageBySlug, getPublishedSiteSettings } from "@/actions/cms/public";
import { PageSectionsRenderer } from "@/components/cms/PageSectionsRenderer";
import { buildCmsPageMetadata } from "@/lib/cms-page";
import type { CmsLocale } from "@/lib/cms-locale";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return buildCmsPageMetadata("disclaimer", locale, {
    title: "Disclaimer | ZenCell Healthcare",
    description: "Important information about website content and product communication.",
  });
}

export default async function DisclaimerPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const loc: CmsLocale = locale === "hi" ? "hi" : "en";
  const [cmsPage, settings] = await Promise.all([
    getPublishedPageBySlug("disclaimer").catch(() => null),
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
          <h1 className="display-heading mt-4">Disclaimer</h1>
          <p className="lead-copy mt-5 max-w-2xl">Important information about website content and product communication.</p>
        </div>
      </section>
      <section className="section-shell py-12 sm:py-16">
        <div className="surface-card max-w-4xl p-6 sm:p-8">
          <div className="space-y-5 text-sm leading-7 text-muted-foreground sm:text-base">
            <p>Information on this website is intended for general business and product enquiry purposes. It is not medical advice, diagnosis, or treatment guidance.</p>
            <p>Product images, compositions, packaging, and availability shown or discussed may vary and are subject to regulatory requirements and business confirmation. Healthcare professionals and partners should rely on approved product documentation and applicable regulations.</p>
            <p>All trademarks, product names, and company names are the property of their respective owners where applicable.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
