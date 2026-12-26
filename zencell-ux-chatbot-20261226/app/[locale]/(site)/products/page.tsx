import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getPublishedCategoryCounts, getPublishedProducts, getPublishedSiteSettings } from "@/actions/cms/public";
import { CategoryPdfCta } from "@/components/site/CategoryPdfCta";
import { CATALOGUE_CATEGORIES } from "@/lib/catalogue";
import { canonicalUrl, publicLocalePath } from "@/lib/site-contact";
import { ProductsClient } from "./products-client";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: "Product Catalogue — 7 Categories | ZenCell Healthcare",
    description:
      "Browse approved pharmaceutical products by category — Tablets, Capsules, Oral Liquids, External Preparations, Medicated Soaps, Veterinary, and Veterinary Powder.",
    alternates: {
      canonical: canonicalUrl("/products", locale),
    },
  };
}

export default async function ProductsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const loc = locale === "hi" ? "hi" : "en";
  const [products, counts, settings] = await Promise.all([
    getPublishedProducts().catch(() => []),
    getPublishedCategoryCounts().catch(() => ({} as Record<string, number>)),
    getPublishedSiteSettings().catch(() => null),
  ]);
  const whatsappNumber = settings?.whatsapp || settings?.phone || null;

  return (
    <div className="bg-[#F5F9FA]">
      <section className="clinical-hero-wash lab-grid-bg border-b border-[#0B1F3A]/8">
        <div className="section-shell py-12 sm:py-16">
          <div className="max-w-3xl">
            <p className="site-eyebrow">Product Catalogue</p>
            <h1 className="site-heading mt-4 text-4xl font-semibold sm:text-5xl">
              Approved formulations across 7 categories.
            </h1>
            <p className="site-lead mt-5 text-base sm:text-lg">
              Browse published products for PCD pharma franchise, third-party manufacturing, and export enquiries. Final pack design and availability are confirmed at order.
            </p>
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href={publicLocalePath("/top-products", loc)} className="site-btn-primary">
              View Top 30 Suggested Products
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link href={publicLocalePath("/approvals", loc)} className="site-btn-secondary">
              Compact Approval List
            </Link>
            <CategoryPdfCta whatsappNumber={whatsappNumber} />
          </div>
        </div>
      </section>

      {/* All 7 categories with live counts */}
      <section className="section-shell pt-10 sm:pt-12">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {CATALOGUE_CATEGORIES.map((c) => {
            const count = counts[c.slug] ?? 0;
            return (
              <Link
                key={c.slug}
                href={publicLocalePath(`/products/${c.slug}`, loc)}
                className="glass-card group flex items-center justify-between gap-3 border border-[#0B1F3A]/10 px-4 py-3.5 transition-colors hover:border-[#12919E]/45"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-[#0B1F3A] group-hover:text-[#0D727D]">
                    {c.name}
                  </div>
                  <div className="text-xs text-[#42546b]">
                    {count > 0 ? `${count} published` : "View category"}
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#0D727D] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            );
          })}
        </div>
      </section>

      <section className="section-shell py-10 sm:py-14">
        <Suspense fallback={null}>
          <ProductsClient
            products={products}
            locale={loc}
            whatsappNumber={whatsappNumber}
            turnstileSiteKey={settings?.turnstile_site_key}
          />
        </Suspense>
        {products.length === 0 ? (
          <div className="glass-card mt-6 border border-[#0B1F3A]/10 p-8 text-sm leading-7 text-[#42546b]">
            Catalogue records are ready to be imported.{" "}
            <Link
              href={publicLocalePath("/contact", loc)}
              className="font-semibold text-[#0D727D] underline underline-offset-4"
            >
              Contact our team
            </Link>{" "}
            for the current product list and availability.
          </div>
        ) : null}
      </section>
    </div>
  );
}
