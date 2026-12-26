import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import "../(site)/site-theme.css";
import { Button } from "@/components/ui/button";
import { getPublishedSiteSettings } from "@/actions/cms/public";
import { SiteTracking } from "@/components/site/SiteTracking";
import { TrackedLink } from "@/components/site/TrackedLink";
import { FloatingActions } from "@/components/site/FloatingActions";
import { DEFAULT_PUBLIC_PHONE_DISPLAY, buildTelHref, buildWhatsAppHref } from "@/lib/site-contact";

export default async function LandingLayout({ children }: { children: React.ReactNode }) {
  const settings = await getPublishedSiteSettings().catch(() => null);
  const brand = settings?.brand_name || "Zencell Healthcare";
  const phone = settings?.phone || DEFAULT_PUBLIC_PHONE_DISPLAY;
  const whatsapp = settings?.whatsapp || phone;

  return (
    <div className="site-theme min-h-screen overflow-x-hidden">
      <header className="glass-nav sticky top-0 z-40">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <Image src="/zencell-logo.png" alt={brand} width={150} height={44} className="h-9 w-auto" priority />
            <span className="hidden text-sm font-semibold text-[#0B1F3A] sm:block">{brand}</span>
          </Link>
          <div className="flex items-center gap-2">
            <TrackedLink
              href={buildTelHref(phone)}
              eventName="call_click"
              eventParams={{ location: "lp_header", phone }}
              className="hidden text-sm font-medium text-[#0B1F3A] hover:text-[#0D727D] sm:block"
            >
              {phone}
            </TrackedLink>
            <Button asChild size="sm" variant="outline" className="rounded-full border-[#12919E]/30">
              <TrackedLink
                href={buildWhatsAppHref(whatsapp)}
                target="_blank"
                rel="noreferrer"
                eventName="whatsapp_click"
                eventParams={{ location: "lp_header" }}
              >
                WhatsApp
              </TrackedLink>
            </Button>
            <Button asChild size="sm" className="site-btn-primary !px-4 !py-2">
              <a href="#enquiry">Get Details</a>
            </Button>
          </div>
        </div>
      </header>
      <main>{children}</main>
      <footer className="border-t border-[#12919E]/20 bg-[#0B1F3A] px-4 pb-24 pt-6 text-center text-xs text-slate-300 sm:pb-6">
        © {new Date().getFullYear()} {brand}. <Link href="/privacy-policy" className="hover:text-[#58c4ce]">Privacy</Link> · <Link href="/disclaimer" className="hover:text-[#58c4ce]">Disclaimer</Link>
      </footer>
      <Suspense fallback={null}>
        <FloatingActions
          brandName={brand}
          whatsapp={whatsapp}
          quoteLabel="Get Quote"
          turnstileSiteKey={settings?.turnstile_site_key}
        />
      </Suspense>
      <SiteTracking
        settings={{
          gtmId: settings?.gtm_id,
          ga4Id: settings?.ga4_id,
          googleAdsId: settings?.google_ads_id,
          metaPixelId: settings?.meta_pixel_id,
        }}
      />
    </div>
  );
}
