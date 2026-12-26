import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { Noto_Sans_Devanagari } from "next/font/google";
import { ArrowRight, Mail, Phone, Search } from "lucide-react";
import "./site-theme.css";
import { getPublishedSiteSettings } from "@/actions/cms/public";
import { SiteTracking } from "@/components/site/SiteTracking";
import { TrackedLink } from "@/components/site/TrackedLink";
import { FloatingActions } from "@/components/site/FloatingActions";
import { MobileFullMenu } from "@/components/site/MobileFullMenu";
import { QuoteListProvider } from "@/components/site/QuoteListContext";
import { CatalogueGateDialog } from "@/components/site/CatalogueGateDialog";
import { DEFAULT_FOOTER_LEGAL_LINKS, DEFAULT_HEADER_MENU, normalizeMenuItems } from "@/lib/cms-defaults";
import { CompanyTrustDetails } from "@/components/site/CompanyTrustDetails";
import { getPublicConfirmedCompanyDetails, resolveTrackingIds } from "@/lib/trust-settings";
import {
  DEFAULT_PUBLIC_PHONE_DISPLAY,
  SITE_URL,
  buildTelHref,
  buildWhatsAppHref,
  publicLocalePath,
} from "@/lib/site-contact";
import { pickLocalizedText, type CmsLocale } from "@/lib/cms-locale";

const notoDevanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-site-hindi",
  display: "swap",
});

function isPublicNavLink(item: { href: string; label_en: string }) {
  const cleanHref = item.href.replace(/^\/(en|hi)(?=\/|$)/, "") || "/";
  if (cleanHref === "/login" || cleanHref === "/sign-in") return false;
  if (/team\s+login/i.test(item.label_en)) return false;
  return true;
}

export default async function SiteLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const loc: CmsLocale = locale === "hi" ? "hi" : "en";
  const settings = await getPublishedSiteSettings().catch(() => null);
  const brand = settings?.brand_name || "Zencell Healthcare";
  const phone = settings?.phone || DEFAULT_PUBLIC_PHONE_DISPLAY;
  const whatsapp = settings?.whatsapp || phone;
  const confirmedDetails = getPublicConfirmedCompanyDetails(settings);
  const trackingIds = resolveTrackingIds(settings);
  const email = confirmedDetails.email;
  const catalogueUrl = settings?.catalogue_url || null;
  const logoUrl = settings?.logo_url?.trim() || "/zencell-logo.png";
  const isCustomLogo = logoUrl !== "/zencell-logo.png";
  const topbarTagline =
    pickLocalizedText(settings?.topbar_tagline_en, settings?.topbar_tagline_hi, loc) ||
    "Quality-focused pharmaceutical partnerships for PCD, manufacturing & export.";
  const headerSubtitle =
    pickLocalizedText(settings?.header_subtitle_en, settings?.header_subtitle_hi, loc) ||
    "Pharmaceutical products & partnerships";
  const footerAbout =
    pickLocalizedText(settings?.footer_about_en, settings?.footer_about_hi, loc) ||
    "ZenCell Healthcare supports distributors, franchise partners, and healthcare businesses with quality-focused pharmaceutical products and professional partnership communication.";
  const footerNote =
    pickLocalizedText(settings?.footer_note_en, settings?.footer_note_hi, loc) ||
    "Business enquiries only. Product availability and supply are subject to applicable regulations and documentation.";
  const headerMenu = normalizeMenuItems(settings?.header_menu, DEFAULT_HEADER_MENU)
    .filter(isPublicNavLink)
    .map((item) => ({
      href: publicLocalePath(item.href, loc),
      rawHref: item.href,
      label: pickLocalizedText(item.label_en, item.label_hi, loc),
    }));
  const footerLegalLinks = normalizeMenuItems(settings?.footer_links, DEFAULT_FOOTER_LEGAL_LINKS)
    .filter(isPublicNavLink)
    .map((item) => ({
      href: publicLocalePath(item.href, loc),
      label: pickLocalizedText(item.label_en, item.label_hi, loc),
    }));
  const siteUrl = SITE_URL;
  const organizationJsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: confirmedDetails.brandName,
    url: siteUrl,
    logo: isCustomLogo ? logoUrl : `${siteUrl}/zencell-logo.png`,
    contactPoint: [{ "@type": "ContactPoint", telephone: phone, contactType: "customer support" }],
  };
  if (email) organizationJsonLd.email = email;
  if (confirmedDetails.address) {
    organizationJsonLd.address = {
      "@type": "PostalAddress",
      streetAddress: confirmedDetails.address,
      addressCountry: "IN",
    };
  }

  return (
    <div className={`site-theme min-h-screen overflow-x-clip ${notoDevanagari.variable}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }} />

      {/* Top clinical utility bar */}
      <div className="border-b border-[#12919E]/15 bg-[#0B1F3A] text-slate-100">
        <div className="section-shell flex min-h-9 items-center justify-between gap-4 py-1.5 text-[12px] tracking-wide">
          <p className="hidden items-center gap-2 text-slate-200 md:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-[#C9A968]" aria-hidden="true" />
            {topbarTagline}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <TrackedLink href={buildTelHref(phone)} eventName="call_click" eventParams={{ location: "topbar" }} className="inline-flex items-center gap-1.5 text-slate-200 transition-colors hover:text-white">
              <Phone className="h-3.5 w-3.5 text-[#58c4ce]" aria-hidden="true" />
              <span>{phone}</span>
            </TrackedLink>
            {email ? (
              <a href={`mailto:${email}`} className="inline-flex items-center gap-1.5 text-slate-200 transition-colors hover:text-white">
                <Mail className="h-3.5 w-3.5 text-[#58c4ce]" aria-hidden="true" />
                <span>{email}</span>
              </a>
            ) : null}
          </div>
        </div>
      </div>

      {/* Frosted glass sticky header */}
      <header className="glass-nav sticky top-0 z-40">
        <div className="section-shell flex items-center justify-between gap-4 py-3.5">
          <Link href={publicLocalePath("/", loc)} className="flex items-center gap-3" aria-label={`${brand} home`}>
            {isCustomLogo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt={brand} className="h-10 w-auto sm:h-11" />
            ) : (
              <Image src="/zencell-logo.png" alt={brand} width={180} height={54} priority className="h-10 w-auto sm:h-11" />
            )}
            <div className="hidden border-l border-[#0B1F3A]/12 pl-3 2xl:block">
              <div className="whitespace-nowrap text-[15px] font-semibold leading-tight text-[#0B1F3A]">{brand}</div>
              <div className="mt-0.5 whitespace-nowrap text-[11px] tracking-wide text-[#42546b]">{headerSubtitle}</div>
            </div>
          </Link>

          <nav className="hidden items-center gap-5 xl:flex" aria-label="Primary">
            {headerMenu.filter((l) => l.rawHref !== "/").slice(0, 6).map((link) => (
              <Link
                key={`${link.href}-${link.label}`}
                href={link.href}
                className="whitespace-nowrap text-sm font-medium text-[#0B1F3A]/80 transition-colors hover:text-[#0D727D]"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="hidden shrink-0 items-center gap-2 md:flex">
            <Link
              href={publicLocalePath("/products", loc)}
              aria-label="Search products"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#12919E]/20 bg-white/85 text-[#0B1F3A] transition-colors hover:border-[#12919E]/50 hover:text-[#0D727D]"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </Link>
            <TrackedLink
              href={buildWhatsAppHref(whatsapp)}
              target="_blank"
              rel="noreferrer"
              eventName="whatsapp_click"
              eventParams={{ location: "header" }}
              className="inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap px-3 text-sm font-semibold text-[#0D727D] transition-colors hover:text-[#0B1F3A]"
            >
              WhatsApp
            </TrackedLink>
            <Link href={publicLocalePath("/contact", loc)} className="site-btn-primary shrink-0 whitespace-nowrap !px-4">
              {settings?.contact_cta_label || "Request Partnership"}
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
          </div>

          <MobileFullMenu
            brand={brand}
            logoUrl={logoUrl}
            isCustomLogo={isCustomLogo}
            links={headerMenu.map((l) => ({ href: l.href, label: l.label }))}
            phone={phone}
            whatsapp={whatsapp}
            ctaLabel={settings?.contact_cta_label || "Request Partnership"}
            locale={loc}
          />
        </div>

        <div className="hidden border-t border-[#0B1F3A]/8 md:block xl:hidden">
          <nav className="section-shell flex gap-5 overflow-x-auto py-2.5 text-sm" aria-label="Secondary">
            {headerMenu.map((link) => (
              <Link
                key={`${link.href}-${link.label}`}
                href={link.href}
                className="whitespace-nowrap font-medium text-[#42546b] transition-colors hover:text-[#0D727D]"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <QuoteListProvider>
      <main className="pb-24 sm:pb-0">{children}</main>

      {/* Calm clinical glass dark-navy footer */}
      <footer className="border-t border-[#12919E]/20 bg-[#0B1F3A] pb-24 text-slate-200 sm:pb-0">
        <div className="section-shell grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-[1.2fr_0.8fr_1fr]">
          <div>
            <div className="flex items-center gap-3">
              {isCustomLogo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logoUrl} alt={brand} className="h-10 w-auto brightness-0 invert" />
              ) : (
                <Image src="/zencell-logo.png" alt={brand} width={150} height={46} className="h-10 w-auto brightness-0 invert" />
              )}
            </div>
            <p className="mt-5 max-w-md text-sm leading-7 text-slate-300">{footerAbout}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href={publicLocalePath("/contact", loc)} className="site-btn-primary">
                Enquire now
              </Link>
              {catalogueUrl ? (
                <CatalogueGateDialog
                  catalogueUrl={catalogueUrl}
                  turnstileSiteKey={settings?.turnstile_site_key}
                  location="footer"
                  triggerLabel="Download catalogue"
                  triggerClassName="inline-flex items-center rounded-full border border-white/25 px-5 py-2.5 text-sm font-medium text-slate-100 transition-colors hover:bg-white/10"
                />
              ) : null}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold tracking-wide text-white">Company</h3>
            <div className="mt-4 grid gap-2.5 text-sm">
              {headerMenu.filter((l) => l.rawHref !== "/").map((link) => (
                <Link
                  key={`${link.href}-${link.label}`}
                  href={link.href}
                  className="text-slate-300 transition-colors hover:text-[#58c4ce]"
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold tracking-wide text-white">Contact</h3>
            <div className="mt-4 space-y-3 text-sm text-slate-300">
              <p>
                <span className="text-slate-400">Phone: </span>
                <TrackedLink className="hover:text-[#58c4ce]" href={buildTelHref(phone)} eventName="call_click" eventParams={{ location: "footer" }}>
                  {phone}
                </TrackedLink>
              </p>
              <p>
                <span className="text-slate-400">WhatsApp: </span>
                <TrackedLink className="hover:text-[#58c4ce]" href={buildWhatsAppHref(whatsapp)} target="_blank" rel="noreferrer" eventName="whatsapp_click" eventParams={{ location: "footer" }}>
                  Chat with our team
                </TrackedLink>
              </p>
              {email ? (
                <p>
                  <span className="text-slate-400">Email: </span>
                  <a className="hover:text-[#58c4ce]" href={`mailto:${email}`}>{email}</a>
                </p>
              ) : null}
              <div className="border-t border-white/10 pt-3">
                <CompanyTrustDetails details={confirmedDetails} variant="footer" />
              </div>
              <div className="pt-2 text-xs leading-6 text-slate-400">
                <p>{footerNote}</p>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
                  {footerLegalLinks.map((link) => (
                    <Link key={`${link.href}-${link.label}`} href={link.href} className="hover:text-[#58c4ce]">
                      {link.label}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="section-shell flex flex-col gap-2 py-5 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} {brand}. All rights reserved.</p>
            <p className="inline-flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#C9A968]" aria-hidden="true" />
              Quality-focused operations. Professional partnership support.
            </p>
          </div>
        </div>
      </footer>

      <Suspense fallback={null}>
        <FloatingActions
          brandName={brand}
          phone={phone}
          whatsapp={whatsapp}
          quoteLabel="Chat"
          turnstileSiteKey={settings?.turnstile_site_key}
          locale={loc}
        />
      </Suspense>
      </QuoteListProvider>
      <SiteTracking settings={trackingIds} />
    </div>
  );
}
