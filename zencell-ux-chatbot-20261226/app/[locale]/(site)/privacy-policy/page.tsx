import type { Metadata } from "next";
import { getPublishedPageBySlug, getPublishedSiteSettings } from "@/actions/cms/public";
import { PageSectionsRenderer } from "@/components/cms/PageSectionsRenderer";
import { buildCmsPageMetadata } from "@/lib/cms-page";
import type { CmsLocale } from "@/lib/cms-locale";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return buildCmsPageMetadata("privacy-policy", locale, {
    title: "Privacy Policy | ZenCell Healthcare",
    description: "How ZenCell Healthcare handles information submitted through this website.",
  });
}

export default async function PrivacyPolicyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const loc: CmsLocale = locale === "hi" ? "hi" : "en";
  const [cmsPage, settings] = await Promise.all([
    getPublishedPageBySlug("privacy-policy").catch(() => null),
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
          <h1 className="display-heading mt-4">Privacy Policy</h1>
          <p className="lead-copy mt-5 max-w-2xl">How ZenCell Healthcare handles information submitted through this website.</p>
        </div>
      </section>
      <section className="section-shell py-12 sm:py-16">
        <div className="surface-card max-w-4xl p-6 sm:p-8">
          <div className="space-y-5 text-sm leading-7 text-muted-foreground sm:text-base">
            <p>ZenCell Healthcare collects information you submit through enquiry forms, including name, contact details, company details, and business requirements, to respond to your enquiry and manage business communication.</p>
            <p>We may use contact details to follow up by phone, WhatsApp, email, or other appropriate channels related to your enquiry. We do not sell personal information.</p>
            <p>Website analytics and advertising tags may be used to understand site usage and campaign performance where configured. You can request correction or deletion of your enquiry-related personal data by contacting us.</p>
            <p><strong className="text-primary">AI question assistant (Google Gemini):</strong> When you choose &ldquo;Ask a question&rdquo;, your typed question is processed server-side by Google Gemini to answer using published product and company information. Phone numbers and email addresses are masked before sending, and order form data is never shared with the AI. Please do not enter personal details in the AI chat.</p>
            <p><strong className="text-primary">Live chat (Tawk.to):</strong> When you choose &ldquo;Talk to our team&rdquo;, the Tawk.to live chat widget loads on demand so you can chat directly with our staff. Tawk.to handles messages and basic technical session data under its own privacy policy.</p>
            <p>For privacy requests, contact: <a className="font-medium text-accent underline decoration-accent/30 underline-offset-4" href="mailto:info@zencellhealthcare.com">info@zencellhealthcare.com</a>.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
