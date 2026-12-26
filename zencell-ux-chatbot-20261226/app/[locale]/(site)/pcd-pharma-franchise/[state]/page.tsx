import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { PublicEnquiryForm } from "../../components/PublicEnquiryForm";
import { TerritoryCheck } from "../territory-check";
import { getPublishedSiteSettings } from "@/actions/cms/public";
import { getPcdStateBySlug } from "@/lib/pcd-states";
import { canonicalUrl, publicLocalePath } from "@/lib/site-contact";
import { JsonLdBreadcrumbs } from "@/components/site/JsonLdBreadcrumbs";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; state: string }>;
}): Promise<Metadata> {
  const { locale, state } = await params;
  const s = getPcdStateBySlug(state);
  if (!s) return { title: "PCD Pharma Franchise | ZenCell Healthcare" };

  const settings = await getPublishedSiteSettings().catch(() => null);
  const entry = ((settings?.state_content ?? {}) as Record<string, any>)[s.slug] || {};
  const hasUniqueContent = Boolean(entry.indexable && String(entry.intro || "").trim().length > 0);

  return {
    title: entry.seoTitle || `PCD Pharma Franchise in ${s.name} | ZenCell Healthcare`,
    description:
      entry.seoDescription ||
      `Explore PCD pharma franchise opportunities in ${s.name} with ZenCell Healthcare. Enquire for district availability, product range, and business support details.`,
    alternates: {
      canonical: canonicalUrl(`/pcd-pharma-franchise/${s.slug}`, locale),
    },
    robots: {
      index: hasUniqueContent,
      follow: true,
    },
  };
}

const PRODUCT_CATEGORIES = [
  "Tablets",
  "Capsules",
  "Syrups",
  "Dry syrups",
  "Ointments",
  "Injections",
  "Nutraceuticals",
];

export default async function PcdStatePage({
  params,
}: {
  params: Promise<{ locale: string; state: string }>;
}) {
  const { locale, state } = await params;
  const s = getPcdStateBySlug(state);
  if (!s) notFound();
  const loc = locale === "hi" ? "hi" : "en";
  const settings = await getPublishedSiteSettings().catch(() => null);
  const entry = ((settings?.state_content ?? {}) as Record<string, any>)[s.slug] || {};
  const customIntro = String(entry.intro || "").trim();

  return (
    <div className="bg-background">
      <JsonLdBreadcrumbs
        locale={loc}
        items={[
          { name: "Home", href: "/" },
          { name: "PCD Pharma Franchise", href: "/pcd-pharma-franchise" },
          { name: s.name, href: `/pcd-pharma-franchise/${s.slug}` },
        ]}
      />
      <section className="border-b border-primary/10 bg-primary text-primary-foreground">
        <div className="section-shell section-pad">
          <div className="max-w-4xl">
            <p className="eyebrow !text-orange-300">PCD Pharma Franchise</p>
            <h1 className="mt-4 font-display text-4xl font-semibold leading-[1.08] tracking-tight text-white sm:text-5xl">
              PCD Pharma Franchise in {s.name}
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-8 text-slate-200 sm:text-lg">
              {customIntro ||
                `ZenCell Healthcare welcomes enquiries for PCD pharma franchise opportunities in ${s.name}. Share your district and business details to discuss product availability, territory discussion, and franchise support.`}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#state-enquiry" className="btn-primary">Request franchise details</a>
              <Link href={publicLocalePath("/pcd-pharma-franchise", loc)} className="btn-secondary-inverse">PCD franchise overview</Link>
            </div>
          </div>
        </div>
      </section>

      <section className="section-shell section-pad">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.05fr]">
          <div className="space-y-10">
            <div>
              <p className="eyebrow">Local opportunity</p>
              <h2 className="display-heading mt-4">Franchise support in {s.name}</h2>
              <div className="mt-6 space-y-3">
                {[
                  "Quality-focused pharmaceutical product range",
                  "District-wise territory discussion based on availability",
                  "Promotional material and product information support",
                  "Responsive enquiry handling and order coordination",
                  "Clear communication for business partners",
                ].map((t) => (
                  <div key={t} className="flex gap-3">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
                    <p className="text-sm leading-7 text-muted-foreground">{t}</p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <p className="eyebrow">Product categories</p>
              <h2 className="mt-3 font-display text-2xl font-semibold text-primary">Range available for discussion</h2>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">Available product range may vary by market and regulatory requirements.</p>
              <div className="mt-5 flex flex-wrap gap-2">
                {PRODUCT_CATEGORIES.map((c) => (
                  <span key={c} className="rounded-full border border-border bg-card px-3 py-1.5 text-sm text-foreground">{c}</span>
                ))}
              </div>
              <div className="mt-5 flex flex-wrap gap-4">
                <Link href={publicLocalePath("/products", loc)} className="inline-flex items-center gap-1 text-sm font-semibold text-accent underline decoration-accent/30 underline-offset-4">View products <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></Link>
                <Link href={publicLocalePath("/contact", loc)} className="inline-flex items-center gap-1 text-sm font-semibold text-accent underline decoration-accent/30 underline-offset-4">Contact us <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></Link>
              </div>
            </div>

            <div className="surface-card p-6 sm:p-7">
              <p className="eyebrow">Territory check</p>
              <h3 className="mt-3 font-display text-2xl font-semibold text-primary">Check territory availability in {s.name}</h3>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">Enter your district to see whether it is currently open for discussion.</p>
              <div className="mt-5"><TerritoryCheck /></div>
            </div>

            <p className="text-xs leading-6 text-muted-foreground">
              Information on this page is for business enquiry purposes only. Product promotion is intended for healthcare professionals and business partners. Availability and approvals are subject to applicable regulations.
            </p>
          </div>

          <div id="state-enquiry" className="surface-card h-fit p-6 sm:p-8 lg:sticky lg:top-24">
            <p className="eyebrow">Franchise enquiry</p>
            <h2 className="mt-3 font-display text-2xl font-semibold text-primary">Enquire for {s.name}</h2>
            <p className="mt-2 mb-6 text-sm leading-7 text-muted-foreground">Submit your details and our team will contact you regarding PCD pharma franchise opportunities in {s.name}.</p>
            <PublicEnquiryForm
              type="PCD_FRANCHISE"
              source="LANDING_PAGE"
              submitLabel="Request franchise details"
              turnstileSiteKey={settings?.turnstile_site_key}
              defaultValues={{ state: s.name }}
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
