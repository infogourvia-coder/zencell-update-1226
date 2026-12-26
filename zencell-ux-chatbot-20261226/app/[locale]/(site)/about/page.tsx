import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Building2, HeartHandshake, ShieldCheck } from "lucide-react";
import { PublicEnquiryForm } from "../components/PublicEnquiryForm";
import { CompanyTrustDetails } from "@/components/site/CompanyTrustDetails";
import { PlantPhotoGallery } from "@/components/site/PlantPhotoGallery";
import { getPublicConfirmedCompanyDetails } from "@/lib/trust-settings";
import { getPublishedPageBySlug, getPublishedSiteSettings } from "@/actions/cms/public";
import { PageSectionsRenderer } from "@/components/cms/PageSectionsRenderer";
import { buildCmsPageMetadata } from "@/lib/cms-page";
import type { CmsLocale } from "@/lib/cms-locale";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return buildCmsPageMetadata("about", locale, {
    title: "About | ZenCell Healthcare",
    description: "Learn about ZenCell Healthcare and our approach to quality-focused pharmaceutical partnerships.",
  });
}

const pillars = [
  { icon: ShieldCheck, title: "Quality-focused approach", desc: "We prioritize clear product communication, careful handling, and responsible business processes." },
  { icon: HeartHandshake, title: "Partner support", desc: "Responsive coordination for franchise, manufacturing, and export enquiries with practical next steps." },
  { icon: Building2, title: "Responsible growth", desc: "Long-term B2B relationships built on clarity, documentation-aware handling, and mutual trust." },
];

export default async function AboutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const loc: CmsLocale = locale === "hi" ? "hi" : "en";
  const [cmsPage, settings] = await Promise.all([
    getPublishedPageBySlug("about").catch(() => null),
    getPublishedSiteSettings().catch(() => null),
  ]);
  const confirmedDetails = getPublicConfirmedCompanyDetails(settings);
  if (cmsPage && cmsPage.sections && cmsPage.sections.length > 0) {
    return (
      <div className="bg-background">
        <PageSectionsRenderer sections={cmsPage.sections as any} locale={loc} turnstileSiteKey={settings?.turnstile_site_key} />
        <PlantPhotoGallery photos={confirmedDetails.gallery} />
      </div>
    );
  }
  return (
    <div className="bg-background">
      <section className="border-b border-border/60 bg-muted/30">
        <div className="section-shell section-pad">
          <div className="max-w-3xl">
            <p className="eyebrow">About ZenCell</p>
            <h1 className="display-heading mt-4">A healthcare partner focused on quality, clarity, and trust.</h1>
            <p className="lead-copy mt-6">
              ZenCell Healthcare works with distributors, franchise partners, and business buyers across PCD pharma franchise, third-party manufacturing, and export segments. Our approach is simple: clear communication, quality-focused products, and responsible business practices.
            </p>
          </div>
        </div>
      </section>

      <section className="section-shell section-pad">
        <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
          <div>
            <p className="eyebrow">Our approach</p>
            <h2 className="font-display mt-4 text-2xl font-semibold tracking-tight text-primary sm:text-3xl">Built for long-term partnerships.</h2>
            <div className="mt-6 space-y-4 text-sm leading-7 text-muted-foreground sm:text-base">
              <p>We aim to support healthcare businesses with dependable communication and product information they can evaluate professionally. Every enquiry is handled with attention to the market context, business requirement, and applicable documentation needs.</p>
              <p>Whether you are exploring a franchise territory, a contract manufacturing requirement, or an export discussion, our team focuses on practical next steps and transparent coordination.</p>
            </div>
            <div className="mt-8 space-y-4">
              {pillars.map((item) => (
                <div key={item.title} className="flex gap-4 border-l border-border pl-4">
                  <item.icon className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold text-primary">{item.title}</p>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <CompanyTrustDetails details={confirmedDetails} variant="card" />
            <div className="surface-card bg-muted/20 p-6 sm:p-8">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">What we support</p>
            <div className="mt-5 space-y-4">
              {[
                ["PCD Pharma Franchise", "Territory-based franchise discussions with responsive partner communication.", "/pcd-pharma-franchise"],
                ["Third-Party Manufacturing", "Contract manufacturing enquiries handled with clear requirement review.", "/third-party-manufacturing"],
                ["Export Enquiries", "Structured international business communication and documentation-aware coordination.", "/export"],
              ].map(([title, desc, href]) => (
                <Link key={href} href={href} className="group block rounded-lg border border-border/70 bg-card p-5 transition-colors hover:border-accent/30">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-display text-lg font-semibold text-primary">{title}</p>
                    <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-accent" aria-hidden="true" />
                  </div>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{desc}</p>
                </Link>
              ))}
            </div>
            <p className="mt-6 text-xs leading-6 text-muted-foreground">Product information is shared for business evaluation. Availability and supply are subject to applicable requirements and confirmation.</p>
          </div>
          </div>
        </div>
      </section>

      <PlantPhotoGallery photos={confirmedDetails.gallery} />

      <section className="border-t border-border/60 bg-muted/30">
        <div className="section-shell section-pad">
          <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr]">
            <div>
              <p className="eyebrow">Contact</p>
              <h2 className="display-heading mt-4">Start a conversation.</h2>
              <p className="lead-copy mt-5">Share your requirement and our team will route it to the right discussion.</p>
            </div>
            <div className="surface-card p-6 sm:p-8">
              <PublicEnquiryForm type="PCD_FRANCHISE" source="WEBSITE" compact submitLabel="Send enquiry" turnstileSiteKey={settings?.turnstile_site_key} fields={[
                { name: "name", label: "Full name", required: true },
                { name: "mobile", label: "Mobile", required: true },
                { name: "email", label: "Email", type: "email" },
                { name: "state", label: "State" },
                { name: "message", label: "Message", textarea: true, full: true },
              ]} />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
