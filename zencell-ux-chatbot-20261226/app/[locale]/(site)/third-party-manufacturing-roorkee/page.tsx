import type { Metadata } from "next";
import { getPublishedSiteSettings } from "@/actions/cms/public";
import { SeoLandingPage } from "@/components/site/SeoLandingPage";
import { DEFAULT_PUBLIC_PHONE_DISPLAY, canonicalUrl } from "@/lib/site-contact";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: "Third-Party Pharma Manufacturing in Roorkee, Uttarakhand | Zencell Healthcare",
    description:
      "Contract and third-party pharmaceutical manufacturing enquiries in Roorkee, Haridwar, Uttarakhand across tablets, capsules, oral liquids, external preparations, medicated soaps, and veterinary care.",
    alternates: { canonical: canonicalUrl("/third-party-manufacturing-roorkee", locale) },
  };
}

export default async function ThirdPartyRoorkeePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const loc = locale === "hi" ? "hi" : "en";
  const settings = await getPublishedSiteSettings().catch(() => null);
  return (
    <SeoLandingPage
      locale={loc}
      whatsapp={settings?.whatsapp || settings?.phone || DEFAULT_PUBLIC_PHONE_DISPLAY}
      turnstileSiteKey={settings?.turnstile_site_key}
      config={{
        slug: "third-party-manufacturing-roorkee",
        eyebrow: "Third-Party Manufacturing — Roorkee, Uttarakhand",
        h1: "Third-Party Pharma Manufacturing in Roorkee, Uttarakhand",
        lead: "Partner with Zencell Healthcare Pvt. Ltd. (Bhagwanpur, Roorkee, Haridwar, Uttarakhand) for contract pharmaceutical manufacturing across human and veterinary formulations.",
        sectionTitle: "Manufacturing capabilities for partner brands",
        highlights: [
          "Tablets, capsules, oral liquids, external preparations, medicated soaps, veterinary products, and veterinary powders",
          "Private-label packaging discussion tailored to your brand name and market requirements",
          "Clear quotation workflow based on exact composition, strength, dosage form, and expected volume",
          "Structured documentation coordination for domestic and export B2B enquiries",
          "Located in Bhagwanpur, Roorkee, Haridwar, Uttarakhand — serving partners across India",
        ],
        categoryHref: "/products",
        categoryLabel: "Browse 7 Categories",
        enquiryType: "BRAND_OWNER",
        waMessage: "Hello Zencell Healthcare, I would like to enquire about third-party pharma manufacturing in Roorkee, Uttarakhand.",
        note: "Minimum order quantities, timelines, packaging formats, and regulatory documentation are confirmed during enquiry review. Business enquiries only.",
      }}
    />
  );
}
