import Link from "next/link";
import { ArrowRight, CheckCircle2, ChevronRight, MessageCircle } from "lucide-react";
import { JsonLdBreadcrumbs } from "@/components/site/JsonLdBreadcrumbs";
import { TrackedLink } from "@/components/site/TrackedLink";
import { PublicEnquiryForm } from "@/app/[locale]/(site)/components/PublicEnquiryForm";
import { buildWhatsAppHref, publicLocalePath } from "@/lib/site-contact";

export type SeoLandingConfig = {
  slug: string;
  eyebrow: string;
  h1: string;
  lead: string;
  sectionTitle: string;
  highlights: string[];
  categoryHref: string;
  categoryLabel: string;
  enquiryType: "PCD_FRANCHISE" | "BRAND_OWNER" | "EXPORT";
  waMessage: string;
  note?: string;
};

export function SeoLandingPage({
  config,
  locale,
  whatsapp,
  turnstileSiteKey,
}: {
  config: SeoLandingConfig;
  locale: "en" | "hi";
  whatsapp: string;
  turnstileSiteKey?: string | null;
}) {
  const waHref = buildWhatsAppHref(whatsapp, config.waMessage);

  return (
    <div className="bg-[#F5F9FA]">
      <JsonLdBreadcrumbs
        locale={locale}
        items={[
          { name: "Home", href: "/" },
          { name: config.eyebrow, href: `/${config.slug}` },
        ]}
      />

      <section className="clinical-hero-wash lab-grid-bg border-b border-[#0B1F3A]/8">
        <div className="section-shell py-12 sm:py-16">
          <nav aria-label="Breadcrumb" className="mb-5 flex items-center gap-1.5 text-xs text-[#42546b]">
            <Link href={publicLocalePath("/", locale)} className="hover:text-[#0D727D]">
              Home
            </Link>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="font-semibold text-[#0B1F3A]">{config.eyebrow}</span>
          </nav>

          <div className="max-w-3xl">
            <p className="site-eyebrow">{config.eyebrow}</p>
            <h1 className="site-heading mt-3 text-4xl font-semibold sm:text-5xl">{config.h1}</h1>
            <p className="site-lead mt-5 text-base sm:text-lg">{config.lead}</p>
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#landing-enquiry" className="site-btn-primary">
              Request Details
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
            <TrackedLink
              href={waHref}
              target="_blank"
              rel="noreferrer"
              eventName="whatsapp_click"
              eventParams={{ location: `lp_${config.slug}` }}
              className="site-btn-teal"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              WhatsApp Enquiry
            </TrackedLink>
            <Link href={publicLocalePath(config.categoryHref, locale)} className="site-btn-secondary">
              {config.categoryLabel}
            </Link>
          </div>
        </div>
      </section>

      <section className="section-shell section-pad">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.05fr]">
          <div className="space-y-6">
            <h2 className="site-heading text-2xl font-semibold sm:text-3xl">{config.sectionTitle}</h2>
            <ul className="space-y-3">
              {config.highlights.map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#12919E]" aria-hidden="true" />
                  <span className="text-sm leading-7 text-[#334155]">{item}</span>
                </li>
              ))}
            </ul>
            {config.note ? (
              <p className="rounded-xl border border-[#0B1F3A]/10 bg-white/80 p-4 text-xs leading-6 text-[#42546b]">
                {config.note}
              </p>
            ) : null}
          </div>

          <div id="landing-enquiry" className="glass-card-strong h-fit p-6 sm:p-8">
            <p className="site-eyebrow">Quick Enquiry</p>
            <h3 className="mt-2 text-2xl font-semibold text-[#0B1F3A]">Share your requirement</h3>
            <p className="mb-6 mt-1.5 text-sm text-[#42546b]">
              Submit basic details and our team will respond with product availability and next steps.
            </p>
            <PublicEnquiryForm
              type={config.enquiryType}
              source="LANDING_PAGE"
              compact
              submitLabel="Send Enquiry"
              turnstileSiteKey={turnstileSiteKey}
              fields={[
                { name: "name", label: "Full name", required: true, placeholder: "Your name" },
                { name: "mobile", label: "Mobile number", required: true, placeholder: "+91..." },
                { name: "state", label: "State", placeholder: "Your state" },
                { name: "message", label: "Requirement", textarea: true, full: true, placeholder: "Share product names, dosage forms, or enquiry details" },
              ]}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
