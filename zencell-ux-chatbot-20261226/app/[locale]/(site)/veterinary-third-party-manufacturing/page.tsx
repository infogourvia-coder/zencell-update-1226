import type { Metadata } from "next";
import { getPublishedSiteSettings } from "@/actions/cms/public";
import { SeoLandingPage } from "@/components/site/SeoLandingPage";
import { DEFAULT_PUBLIC_PHONE_DISPLAY, canonicalUrl } from "@/lib/site-contact";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: "Veterinary Third-Party Manufacturing in India | Zencell Healthcare",
    description:
      "Third-party and contract manufacturing for veterinary boluses, tablets, oral liquids, and veterinary powders by Zencell Healthcare Pvt. Ltd.",
    alternates: { canonical: canonicalUrl("/veterinary-third-party-manufacturing", locale) },
  };
}

export default async function VetThirdPartyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const loc = locale === "hi" ? "hi" : "en";
  const settings = await getPublishedSiteSettings().catch(() => null);
  return (
    <SeoLandingPage
      locale={loc}
      whatsapp={settings?.whatsapp || settings?.phone || DEFAULT_PUBLIC_PHONE_DISPLAY}
      turnstileSiteKey={settings?.turnstile_site_key}
      config={{
        slug: "veterinary-third-party-manufacturing",
        eyebrow: "Veterinary Third-Party Manufacturing",
        h1: "Veterinary Third-Party Manufacturing for Animal Healthcare Brands",
        lead: "Discuss contract manufacturing for veterinary boluses, tablets, oral liquids, and veterinary powders under your brand name with Zencell Healthcare.",
        sectionTitle: "Dedicated veterinary manufacturing support",
        highlights: [
          "Bolus foil strips, alu-alu tablet strips, oral liquid bottles, and veterinary powder containers",
          "Every veterinary pack clearly marked: For Veterinary Use Only — Not for Human Use",
          "Exact composition and dosage-form verification before artwork and batch planning",
          "Direct B2B coordination for livestock, dairy, and animal healthcare marketers",
        ],
        categoryHref: "/products/veterinary",
        categoryLabel: "View Veterinary Range",
        enquiryType: "BRAND_OWNER",
        waMessage: "Hello Zencell Healthcare, I would like details on veterinary third-party manufacturing.",
        note: "For Veterinary Use Only — Not for Human Use. Availability, pack options, and documentation are confirmed at order.",
      }}
    />
  );
}
