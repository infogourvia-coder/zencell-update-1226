import type { Metadata } from "next";
import { getPublishedSiteSettings } from "@/actions/cms/public";
import { SeoLandingPage } from "@/components/site/SeoLandingPage";
import { DEFAULT_PUBLIC_PHONE_DISPLAY, canonicalUrl } from "@/lib/site-contact";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: "Veterinary PCD Pharma Franchise | Zencell Healthcare",
    description:
      "Explore veterinary PCD pharma franchise enquiries across India with Zencell Healthcare — boluses, tablets, oral liquids, and veterinary powders.",
    alternates: { canonical: canonicalUrl("/veterinary-pcd-franchise", locale) },
  };
}

export default async function VetPcdPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const loc = locale === "hi" ? "hi" : "en";
  const settings = await getPublishedSiteSettings().catch(() => null);
  return (
    <SeoLandingPage
      locale={loc}
      whatsapp={settings?.whatsapp || settings?.phone || DEFAULT_PUBLIC_PHONE_DISPLAY}
      turnstileSiteKey={settings?.turnstile_site_key}
      config={{
        slug: "veterinary-pcd-franchise",
        eyebrow: "Veterinary PCD Franchise",
        h1: "Veterinary PCD Pharma Franchise Opportunities",
        lead: "Connect with Zencell Healthcare to discuss veterinary product availability and district-level franchise enquiries across India.",
        sectionTitle: "What we offer veterinary partners",
        highlights: [
          "Comprehensive veterinary formulation catalogue including boluses and oral powders",
          "District-wise territory discussion subject to availability confirmation",
          "Product sheets and clear enquiry-led order coordination",
          "Strict veterinary labelling compliance across packaging designs",
        ],
        categoryHref: "/products/veterinary",
        categoryLabel: "Explore Veterinary Products",
        enquiryType: "PCD_FRANCHISE",
        waMessage: "Hello Zencell Healthcare, I would like to enquire about a veterinary PCD pharma franchise.",
        note: "Territory availability, documentation, and product supply are confirmed by our team. For business enquiries only.",
      }}
    />
  );
}
