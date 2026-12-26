import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, MessageCircle } from "lucide-react";
import { getPublishedSiteSettings } from "@/actions/cms/public";
import { TrackedLink } from "@/components/site/TrackedLink";
import {
  DEFAULT_PUBLIC_PHONE_DISPLAY,
  buildWhatsAppHref,
  publicLocalePath,
} from "@/lib/site-contact";

export const metadata: Metadata = {
  title: "Thank You | ZenCell Healthcare",
  description: "Your enquiry has been received by ZenCell Healthcare.",
  robots: { index: false, follow: true },
};

export default async function ThankYouPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  const loc = locale === "hi" ? "hi" : "en";
  const sp = await searchParams;
  const ref = typeof sp.ref === "string" ? sp.ref.slice(0, 64) : "";
  const trackRaw = typeof sp.track === "string" ? sp.track : "";
  const safeTrack =
    trackRaw.startsWith("/") && !trackRaw.startsWith("//") ? trackRaw : "";

  const settings = await getPublishedSiteSettings().catch(() => null);
  const waNumber = settings?.whatsapp || settings?.phone || DEFAULT_PUBLIC_PHONE_DISPLAY;
  const waText = ref
    ? `Hello Zencell Healthcare, I just submitted an enquiry (Ref: ${ref}) and would like to follow up.`
    : "Hello Zencell Healthcare, I just submitted an enquiry on your website.";

  return (
    <div className="bg-[#F5F9FA]">
      <section className="section-shell py-16 sm:py-24">
        <div className="glass-card-strong mx-auto max-w-2xl border border-emerald-200/80 bg-white p-8 text-center sm:p-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
          </div>
          <p className="site-eyebrow mt-5 justify-center !text-emerald-700">Enquiry Received</p>
          <h1 className="site-heading mt-3 text-3xl font-semibold sm:text-4xl">
            Thank you for contacting ZenCell Healthcare.
          </h1>
          <p className="mt-4 text-sm leading-7 text-[#42546b] sm:text-base">
            Our team has received your requirement and will reach out through the contact details you shared.
          </p>

          {ref ? (
            <div className="mt-6 inline-block rounded-lg border border-emerald-200 bg-emerald-50 px-5 py-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
                Reference ID
              </p>
              <p className="mt-1 font-mono text-lg font-bold text-emerald-950">{ref}</p>
            </div>
          ) : null}

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <TrackedLink
              href={buildWhatsAppHref(waNumber, waText)}
              target="_blank"
              rel="noreferrer"
              eventName="whatsapp_click"
              eventParams={{ location: "thank_you_page", ref_id: ref || undefined }}
              className="site-btn-teal"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              Follow up on WhatsApp
            </TrackedLink>
            {safeTrack ? (
              <Link href={safeTrack} className="site-btn-secondary">
                Track enquiry status
              </Link>
            ) : null}
            <Link href={publicLocalePath("/products", loc)} className="site-btn-primary">
              Browse products
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
