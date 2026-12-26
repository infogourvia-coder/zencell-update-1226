import type { Metadata } from "next";
import { getPublishedSiteSettings } from "@/actions/cms/public";
import { SeoLandingPage } from "@/components/site/SeoLandingPage";
import { DEFAULT_PUBLIC_PHONE_DISPLAY, canonicalUrl } from "@/lib/site-contact";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: "Medicated Soap Manufacturing (Third-Party) | Zencell Healthcare",
    description:
      "Third-party and private-label medicated bar soap manufacturing by Zencell Healthcare Pvt. Ltd. Enquire for dermatological soap formulations and custom carton packaging.",
    alternates: { canonical: canonicalUrl("/medicated-soap-manufacturing", locale) },
  };
}

export default async function MedicatedSoapMfgPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const loc = locale === "hi" ? "hi" : "en";
  const settings = await getPublishedSiteSettings().catch(() => null);
  return (
    <SeoLandingPage
      locale={loc}
      whatsapp={settings?.whatsapp || settings?.phone || DEFAULT_PUBLIC_PHONE_DISPLAY}
      turnstileSiteKey={settings?.turnstile_site_key}
      config={{
        slug: "medicated-soap-manufacturing",
        eyebrow: "Medicated Soap Manufacturing",
        h1: "Medicated Bar Soap Contract Manufacturing",
        lead: "Manufacture medicated bar soaps under your own brand name with wrapped soap bars and outer carton coordination from Zencell Healthcare.",
        sectionTitle: "Medicated soap manufacturing workflow",
        highlights: [
          "Browse approved medicated soap compositions directly in our online catalogue",
          "Wrapped bar soap and outer carton packaging discussion for your brand",
          "Clear quotation based on exact composition, volume, and artwork needs",
          "Responsive B2B follow-up for dermatology marketers and PCD partners",
        ],
        categoryHref: "/products/medicated-soaps",
        categoryLabel: "View Medicated Soaps",
        enquiryType: "BRAND_OWNER",
        waMessage: "Hello Zencell Healthcare, I would like details on medicated soap third-party manufacturing.",
        note: "Final pack design, batch size, and regulatory documentation are confirmed at order. Business enquiries only.",
      }}
    />
  );
}
