import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Beaker,
  Building2,
  CheckCircle2,
  Droplets,
  FileCheck2,
  FlaskConical,
  Layers,
  PawPrint,
  Pill,
  ShieldCheck,
  Sparkles,
  Syringe,
} from "lucide-react";
import { getPublishedPageBySlug, getPublishedSiteSettings } from "@/actions/cms/public";
import { EnquiryAssistant } from "@/components/site/EnquiryAssistant";
import { PageSectionsRenderer } from "@/components/cms/PageSectionsRenderer";
import { FadeUp } from "@/components/site/SiteMotion";
import { InteractiveHero } from "@/components/site/InteractiveHero";
import { SectionHeading } from "@/components/site/SectionHeading";
import { CategoryTile } from "@/components/site/CategoryTile";
import { HowItWorksTabs } from "@/components/site/HowItWorksTabs";
import { buildCmsPageMetadata } from "@/lib/cms-page";
import { getPublicConfirmedCompanyDetails } from "@/lib/trust-settings";
import type { CmsLocale } from "@/lib/cms-locale";
import { DEFAULT_PUBLIC_PHONE_DISPLAY, publicLocalePath } from "@/lib/site-contact";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return buildCmsPageMetadata("home", locale, {
    title: "ZenCell Healthcare | 280+ Approved Molecules, One Manufacturing Partner",
    description:
      "ZenCell Healthcare supports distributors, franchise partners, and healthcare brands across third-party manufacturing, PCD pharma franchise, and export.",
  });
}

const categories = [
  {
    key: "tablets",
    title: "Tablets",
    subtitle: "Film-coated, uncoated, chewable, and dispersible tablet formulations.",
    imageSrc: "/images/site/category-tablet.webp",
    icon: Pill,
    accent: "teal" as const,
  },
  {
    key: "capsules",
    title: "Capsules",
    subtitle: "Hard-gelatin and specialty capsule formulations for partner brands.",
    imageSrc: "/images/site/category-capsule.webp",
    icon: FlaskConical,
    accent: "blue" as const,
  },
  {
    key: "oral-liquids",
    title: "Oral Liquids",
    subtitle: "Syrups, suspensions, and oral drops across key therapeutic areas.",
    icon: Beaker,
    accent: "blue" as const,
  },
  {
    key: "external-preparations",
    title: "External Preparations",
    subtitle: "Topical creams, ointments, gels, lotions, and dusting powders.",
    imageSrc: "/images/site/category-ointment.webp",
    icon: Droplets,
    accent: "teal" as const,
  },
  {
    key: "medicated-soaps",
    title: "Medicated Soaps",
    subtitle: "Dermatological medicated bar soaps for third-party manufacturing.",
    icon: Sparkles,
    accent: "gold" as const,
  },
  {
    key: "veterinary",
    title: "Veterinary",
    subtitle: "Dedicated veterinary boluses, tablets, and liquid formulations.",
    imageSrc: "/images/site/category-veterinary.webp",
    icon: PawPrint,
    accent: "gold" as const,
  },
  {
    key: "veterinary-powder",
    title: "Veterinary Powder",
    subtitle: "Oral and water-soluble veterinary powder formulations.",
    icon: Syringe,
    accent: "teal" as const,
  },
];

const qualityHighlights = [
  "Published product entries reviewed against approval records before listing",
  "Clear composition and dosage-form specs for B2B evaluation",
  "No fabricated prices, stock claims, or unverified certificates",
  "Documentation shared directly during verified business enquiry",
];

export default async function PublicHomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const loc: CmsLocale = locale === "hi" ? "hi" : "en";
  const [cmsPage, settings] = await Promise.all([
    getPublishedPageBySlug("home").catch(() => null),
    getPublishedSiteSettings().catch(() => null),
  ]);

  if (cmsPage && cmsPage.sections && cmsPage.sections.length > 0) {
    return (
      <div className="bg-[#F5F9FA]">
        <PageSectionsRenderer sections={cmsPage.sections as any} locale={loc} turnstileSiteKey={settings?.turnstile_site_key} />
      </div>
    );
  }

  const brand = settings?.brand_name || "ZenCell Healthcare";
  const confirmed = getPublicConfirmedCompanyDetails(settings);

  const trustItems = [
    { icon: Layers, label: "280+ approved molecules", detail: "7 dosage categories" },
    { icon: Building2, label: "Human & veterinary ranges", detail: "Manufacturing & PCD" },
    { icon: FileCheck2, label: "Documentation-ready B2B", detail: "Direct team coordination" },
    confirmed.drugLicenseNo
      ? { icon: ShieldCheck, label: "Verified drug licences", detail: confirmed.drugLicenseNo }
      : { icon: ShieldCheck, label: "Compliance-aware process", detail: "Reviewed before publishing" },
  ];

  return (
    <div className="bg-[#F5F9FA]">
      {/* 1. Hero hook with two clear paths & interactive canvas animation */}
      <InteractiveHero
        brand={brand}
        defaultHeadline="280+ approved molecules. One manufacturing partner."
        manufacturingHref={publicLocalePath("/third-party-manufacturing", loc)}
        franchiseHref={publicLocalePath("/pcd-pharma-franchise", loc)}
        productsHref={publicLocalePath("/products", loc)}
      />

      {/* 2. Trust strip (verified factual items only) */}
      <section aria-label="Key facts" className="border-b border-[#0B1F3A]/8 bg-white">
        <div className="section-shell grid grid-cols-1 gap-4 py-6 sm:grid-cols-2 lg:grid-cols-4">
          {trustItems.map((item) => (
            <div key={item.label} className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#eef6f8] text-[#0D727D]">
                <item.icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#0B1F3A]">{item.label}</p>
                <p className="mt-0.5 text-xs leading-5 text-[#42546b]">{item.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Product categories */}
      <section className="section-shell section-pad">
        <FadeUp>
          <SectionHeading
            eyebrow="Product categories"
            title="Browse 7 dosage categories."
            description="Select a category to explore approved formulations and request details on WhatsApp."
            action={
              <Link href={publicLocalePath("/products", loc)} className="site-btn-secondary w-full sm:w-auto">
                View all products
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            }
          />
        </FadeUp>
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-4">
          {categories.map((cat, idx) => (
            <FadeUp key={cat.key} delay={idx * 0.03} className="h-full">
              <CategoryTile
                href={publicLocalePath(`/products/${cat.key}`, loc)}
                title={cat.title}
                subtitle={cat.subtitle}
                imageSrc={cat.imageSrc}
                icon={cat.icon}
                accent={cat.accent}
              />
            </FadeUp>
          ))}
          <FadeUp delay={0.21} className="h-full">
            <Link
              href={publicLocalePath("/products", loc)}
              className="flex h-full min-h-[260px] flex-col justify-between rounded-[18px] border border-[#12919E]/25 bg-gradient-to-br from-[#0B1F3A] to-[#0D727D] p-6 text-white shadow-sm transition-transform duration-200 hover:-translate-y-1"
            >
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#7ae0ea]">
                  Full Catalogue
                </p>
                <h3 className="mt-3 text-2xl font-semibold leading-snug text-white">
                  Explore all 280+ approved molecules.
                </h3>
                <p className="mt-2 text-sm leading-6 text-slate-200">
                  Search by name, composition, or category and get the product list on WhatsApp.
                </p>
              </div>
              <span className="mt-6 inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-white">
                Browse all products
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </span>
            </Link>
          </FadeUp>
        </div>
      </section>

      {/* 4. How manufacturing / franchise works */}
      <section className="border-y border-[#0B1F3A]/8 bg-white/80">
        <div className="section-shell section-pad">
          <FadeUp>
            <SectionHeading
              eyebrow="How it works"
              title="Three straightforward steps to get started."
              description="Switch between third-party manufacturing and PCD pharma franchise workflows."
            />
          </FadeUp>
          <div className="mt-8">
            <HowItWorksTabs
              manufacturingHref={publicLocalePath("/third-party-manufacturing", loc)}
              franchiseHref={publicLocalePath("/pcd-pharma-franchise", loc)}
            />
          </div>
        </div>
      </section>

      {/* 5. Quality and approvals */}
      <section className="section-shell section-pad">
        <div className="glass-card-strong grid gap-8 border border-[#12919E]/18 p-6 sm:p-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:p-10">
          <FadeUp>
            <p className="site-eyebrow">Quality &amp; approvals</p>
            <h2 className="site-heading mt-3 text-3xl sm:text-4xl">
              Clear documentation. Verified listings only.
            </h2>
            <p className="site-lead mt-4">
              Every published product entry is checked for exact composition and dosage form. Commercial terms, final artwork, and regulatory documents are confirmed directly during enquiry.
            </p>
            <ul className="mt-6 space-y-3">
              {qualityHighlights.map((point) => (
                <li key={point} className="flex items-start gap-3 text-base text-[#0B1F3A]/85">
                  <CheckCircle2 className="mt-1 h-5 w-5 shrink-0 text-[#12919E]" aria-hidden="true" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link href={publicLocalePath("/approvals", loc)} className="site-btn-primary w-full sm:w-auto">
                Search Approval List
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link href={publicLocalePath("/quality-compliance", loc)} className="site-btn-secondary w-full sm:w-auto">
                Quality &amp; Compliance
              </Link>
            </div>
          </FadeUp>

          <FadeUp delay={0.08} className="grid gap-4">
            <div className="rounded-2xl border border-[#0B1F3A]/10 bg-white p-6">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0D727D]">Shortlist</p>
              <h3 className="mt-2 text-xl font-semibold text-[#0B1F3A]">Top 30 Suggested Products</h3>
              <p className="mt-2 text-base text-[#42546b]">
                A curated starting list for franchise and manufacturing enquiries (suggested shortlist, not sales data).
              </p>
              <Link
                href={publicLocalePath("/top-products", loc)}
                className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[#0D727D] hover:text-[#0B1F3A]"
              >
                Explore Top 30
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="rounded-2xl border border-[#12919E]/20 bg-[#eef6f8] p-6">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0D727D]">Compliance note</p>
              <p className="mt-2 text-sm leading-6 text-[#0B1F3A]/85">
                {confirmed.drugLicenseNo
                  ? `Confirmed licences: ${confirmed.drugLicenseNo}. `
                  : ""}
                Certification marks are displayed only after verified documentary supply. Product information is for B2B evaluation only.
              </p>
            </div>
          </FadeUp>
        </div>
      </section>

      {/* 6. Enquiry */}
      <section id="enquiry" className="clinical-hero-wash border-t border-[#0B1F3A]/8">
        <div className="section-shell grid gap-8 section-pad lg:grid-cols-[0.88fr_1.12fr] lg:items-start">
          <FadeUp>
            <SectionHeading
              eyebrow="Start an enquiry"
              title="Tell us what you need."
              description="Share your name, mobile number, state, and requirement. Additional business details are optional."
            />
          </FadeUp>

          <FadeUp delay={0.08}>
            <EnquiryAssistant
              whatsappNumber={settings?.whatsapp || settings?.phone || DEFAULT_PUBLIC_PHONE_DISPLAY}
              turnstileSiteKey={settings?.turnstile_site_key}
            />
          </FadeUp>
        </div>
      </section>
    </div>
  );
}
