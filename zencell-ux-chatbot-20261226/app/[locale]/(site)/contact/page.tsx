import type { Metadata } from "next";
import { Mail, MapPin, Phone } from "lucide-react";
import { PublicEnquiryForm } from "../components/PublicEnquiryForm";
import { TrackedLink } from "@/components/site/TrackedLink";
import { CompanyTrustDetails } from "@/components/site/CompanyTrustDetails";
import { PlantPhotoGallery } from "@/components/site/PlantPhotoGallery";
import { getPublicConfirmedCompanyDetails } from "@/lib/trust-settings";
import { getPublishedPageBySlug, getPublishedProducts, getPublishedSiteSettings } from "@/actions/cms/public";
import { PageSectionsRenderer } from "@/components/cms/PageSectionsRenderer";
import { buildCmsPageMetadata } from "@/lib/cms-page";
import {
  DEFAULT_PUBLIC_PHONE_DISPLAY,
  buildTelHref,
  buildWhatsAppHref,
} from "@/lib/site-contact";
import { pickLocalizedText, type CmsLocale } from "@/lib/cms-locale";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return buildCmsPageMetadata("contact", locale, {
    title: "Contact | ZenCell Healthcare",
    description: "Contact ZenCell Healthcare for PCD franchise, third-party manufacturing, or export enquiries.",
  });
}

function labelForType(t?: string) {
  if (t === "BRAND_OWNER") return "Third-Party Manufacturing";
  if (t === "EXPORT") return "Export";
  return "PCD Pharma Franchise";
}

export default async function ContactPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  const loc: CmsLocale = locale === "hi" ? "hi" : "en";
  const sp = await searchParams;
  const typeParam = typeof sp.type === "string" ? sp.type : undefined;
  const type = (typeParam === "BRAND_OWNER" || typeParam === "EXPORT" || typeParam === "PCD_FRANCHISE") ? typeParam : "PCD_FRANCHISE";
  const product = typeof sp.product === "string" ? sp.product : undefined;
  const [cmsPage, settings, publishedProducts] = await Promise.all([
    getPublishedPageBySlug("contact").catch((err) => {
      console.error("[CONTACT_PAGE_CMS_LOAD]", err);
      return null;
    }),
    getPublishedSiteSettings().catch((err) => {
      console.error("[CONTACT_PAGE_SETTINGS_LOAD]", err);
      return null;
    }),
    getPublishedProducts().catch((err) => {
      console.error("[CONTACT_PAGE_PRODUCTS_LOAD]", err);
      return [];
    }),
  ]);
  const productOptions = publishedProducts.map((p) => {
    const label = [p.name, p.strength, p.dosage_form].filter(Boolean).join(" · ");
    return { label, value: p.name };
  });
  const phone = settings?.phone || DEFAULT_PUBLIC_PHONE_DISPLAY;
  const confirmedDetails = getPublicConfirmedCompanyDetails(settings);
  const email = confirmedDetails.email;
  const wa = settings?.whatsapp || phone;
  const waHref = buildWhatsAppHref(wa);
  const telHref = buildTelHref(phone);
  const turnstileSiteKey = settings?.turnstile_site_key;
  const businessHours = pickLocalizedText(settings?.business_hours_en, settings?.business_hours_hi, loc);

  if (cmsPage && cmsPage.sections && cmsPage.sections.length > 0) {
    return (
      <div className="bg-background">
        <PageSectionsRenderer sections={cmsPage.sections as any} locale={loc} turnstileSiteKey={turnstileSiteKey} />
        <PlantPhotoGallery photos={confirmedDetails.gallery} />
      </div>
    );
  }

  return (
    <div className="bg-background">
      <section className="border-b border-border/60 bg-muted/30">
        <div className="section-shell section-pad">
          <div className="max-w-3xl">
            <p className="eyebrow">Contact</p>
            <h1 className="display-heading mt-4">Get in touch with the right team.</h1>
            <p className="lead-copy mt-6">Send your requirement for PCD franchise, third-party manufacturing, or export. We handle enquiries professionally and route them to the appropriate discussion.</p>
          </div>
        </div>
      </section>

      <section className="section-shell section-pad">
        <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
          <div className="surface-card p-6 sm:p-8">
            <div className="mb-6 flex flex-wrap gap-2">
              {(["PCD_FRANCHISE", "BRAND_OWNER", "EXPORT"] as const).map((t) => (
                <a key={t} href={`/contact?type=${t}${product ? `&product=${encodeURIComponent(product)}` : ""}`} className={`rounded-full border px-4 py-2 text-xs font-semibold tracking-wide transition-colors ${type === t ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:border-accent/40 hover:text-primary"}`}>
                  {labelForType(t)}
                </a>
              ))}
            </div>
            <div className="border-b border-border/60 pb-6">
              <h2 className="font-display text-2xl font-semibold text-primary">{labelForType(type)} enquiry</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">Provide the details below and our team will respond with the relevant next step.</p>
              {product && <p className="mt-3 text-sm text-muted-foreground">Product of interest: <span className="font-medium text-primary">{product}</span></p>}
            </div>
            <div className="mt-6">
              {type === "BRAND_OWNER" ? (
                <PublicEnquiryForm type="BRAND_OWNER" source="WEBSITE" defaultProduct={product} productOptions={productOptions} submitLabel="Submit enquiry" turnstileSiteKey={turnstileSiteKey} fields={[
                  { name: "name", label: "Full name", required: true },
                  { name: "mobile", label: "Mobile", required: true },
                  { name: "state", label: "State" },
                  { name: "message", label: "Requirement", textarea: true, full: true, placeholder: "Product, quantity, or manufacturing details" },
                  { name: "company", label: "Company / Brand name", optional: true },
                  { name: "email", label: "Email", type: "email", optional: true },
                  { name: "product_category", label: "Product category", optional: true },
                  { name: "products_interest", label: "Products of interest", optional: true },
                  { name: "expected_monthly_qty", label: "Expected monthly quantity", optional: true },
                  { name: "packaging_needs", label: "Packaging needs", optional: true },
                ]} />
              ) : type === "EXPORT" ? (
                <PublicEnquiryForm type="EXPORT" source="WEBSITE" defaultProduct={product} productOptions={productOptions} submitLabel="Submit enquiry" turnstileSiteKey={turnstileSiteKey} fields={[
                  { name: "name", label: "Full name", required: true },
                  { name: "mobile", label: "Mobile / WhatsApp", required: true },
                  { name: "country", label: "Country", required: true },
                  { name: "message", label: "Requirement", textarea: true, full: true, placeholder: "Products, destination market, or export volume" },
                  { name: "company", label: "Company", optional: true },
                  { name: "email", label: "Email", type: "email", optional: true },
                  { name: "products_interest", label: "Products of interest", optional: true },
                  { name: "quantity", label: "Quantity", optional: true },
                  { name: "preferred_incoterms", label: "Preferred Incoterms", optional: true },
                  { name: "preferred_port", label: "Preferred port", optional: true },
                ]} />
              ) : (
                <PublicEnquiryForm type="PCD_FRANCHISE" source="WEBSITE" defaultProduct={product} productOptions={productOptions} submitLabel="Submit enquiry" turnstileSiteKey={turnstileSiteKey} fields={[
                  { name: "name", label: "Full name", required: true },
                  { name: "mobile", label: "Mobile", required: true },
                  { name: "state", label: "State" },
                  { name: "message", label: "Requirement", textarea: true, full: true, placeholder: "Territory, products of interest, or partnership details" },
                  { name: "firm_name", label: "Firm / Company name", optional: true },
                  { name: "email", label: "Email", type: "email", optional: true },
                  { name: "district", label: "District", optional: true },
                  { name: "pincode", label: "Pincode", optional: true },
                  { name: "territory_wanted", label: "Territory wanted", optional: true },
                  { name: "products_interest", label: "Products of interest", optional: true },
                  { name: "quantity", label: "Quantity", optional: true },
                ]} />
              )}
            </div>
          </div>

          <aside className="space-y-4">
            <div className="surface-card p-6">
              <h3 className="font-display text-xl font-semibold text-primary">Contact details</h3>
              <div className="mt-5 space-y-4 text-sm text-muted-foreground">
                <p className="flex items-start gap-3"><Phone className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" /><span><span className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Phone</span><TrackedLink className="text-primary hover:text-accent" href={telHref} eventName="call_click" eventParams={{ location: "contact_page", phone }}>{phone}</TrackedLink></span></p>
                <p className="flex items-start gap-3"><span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-accent/15 text-[10px] font-bold text-accent">W</span><span><span className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">WhatsApp</span><TrackedLink className="text-primary hover:text-accent" href={waHref} eventName="whatsapp_click" eventParams={{ location: "contact_page" }} target="_blank" rel="noreferrer">{wa}</TrackedLink></span></p>
                {email ? (
                  <p className="flex items-start gap-3"><Mail className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" /><span><span className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Email</span><a className="text-primary hover:text-accent" href={`mailto:${email}`}>{email}</a></span></p>
                ) : null}
              </div>
            </div>
            <CompanyTrustDetails details={confirmedDetails} variant="card" />
            <div className="rounded-xl border border-primary/10 bg-primary p-6 text-primary-foreground">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-orange-300" aria-hidden="true" />
                <h3 className="font-display text-lg font-semibold">Business hours</h3>
              </div>
              {businessHours ? (
                <p className="mt-4 whitespace-pre-line text-sm text-slate-200">{businessHours}</p>
              ) : (
                <>
                  <p className="mt-4 text-sm text-slate-200">Monday – Saturday</p>
                  <p className="mt-1 text-sm text-slate-300">9:30 AM – 6:30 PM (IST)</p>
                </>
              )}
              <p className="mt-4 text-xs leading-6 text-slate-400">For urgent enquiries, use WhatsApp. Business enquiries only.</p>
            </div>
          </aside>
        </div>
      </section>

      <PlantPhotoGallery photos={confirmedDetails.gallery} />
    </div>
  );
}
