import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ChevronRight } from "lucide-react";
import {
  getPublishedProductBySlug,
  getPublishedProductsByCategory,
  getPublishedSiteSettings,
} from "@/actions/cms/public";
import { CATALOGUE_CATEGORY_MAP } from "@/lib/catalogue";
import { canonicalUrl, publicLocalePath } from "@/lib/site-contact";
import { ProductsClient } from "../products-client";
import { CategoryPdfCta } from "@/components/site/CategoryPdfCta";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; category: string }>;
}): Promise<Metadata> {
  const { locale, category } = await params;
  const cat = CATALOGUE_CATEGORY_MAP.get(category);
  if (!cat) return { title: "Products | ZenCell Healthcare" };
  const settings = await getPublishedSiteSettings().catch(() => null);
  const custom = ((settings?.category_content ?? {}) as Record<string, any>)[category] || {};
  const title = custom.seoTitle || `${cat.name} | ZenCell Healthcare`;
  const description = custom.seoDescription || cat.intro;
  return {
    title,
    description,
    alternates: { canonical: canonicalUrl(`/products/${cat.slug}`, locale) },
  };
}

export default async function CategoryProductsPage({
  params,
}: {
  params: Promise<{ locale: string; category: string }>;
}) {
  const { locale, category } = await params;
  const loc = locale === "hi" ? "hi" : "en";
  const cat = CATALOGUE_CATEGORY_MAP.get(category);

  // Backwards-compatibility: if someone hits a legacy flat /products/<product-slug> URL,
  // redirect published products to /products/<category>/<slug>; return 404 for drafts/unknowns.
  if (!cat) {
    const legacy = await getPublishedProductBySlug(category).catch(() => null);
    if (legacy && legacy.slug && legacy.category_slug) {
      redirect(publicLocalePath(`/products/${legacy.category_slug}/${legacy.slug}`, loc));
    }
    notFound();
  }

  const [products, settings] = await Promise.all([
    getPublishedProductsByCategory(cat.slug).catch(() => []),
    getPublishedSiteSettings().catch(() => null),
  ]);
  const custom = ((settings?.category_content ?? {}) as Record<string, any>)[cat.slug] || {};
  const intro = custom.intro || cat.intro;
  const whatsappNumber = settings?.whatsapp || settings?.phone || null;

  return (
    <div className="bg-[#F5F9FA]">
      <section className="clinical-hero-wash lab-grid-bg border-b border-[#0B1F3A]/8">
        <div className="section-shell py-12 sm:py-16">
          <nav aria-label="Breadcrumb" className="mb-5 flex items-center gap-1.5 text-xs text-[#42546b]">
            <Link href={publicLocalePath("/", loc)} className="hover:text-[#0D727D]">Home</Link>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            <Link href={publicLocalePath("/products", loc)} className="hover:text-[#0D727D]">Products</Link>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="font-semibold text-[#0B1F3A]">{cat.name}</span>
          </nav>

          <div className="max-w-3xl">
            <p className="site-eyebrow">Category</p>
            <h1 className="site-heading mt-3 text-4xl font-semibold sm:text-5xl">
              {custom.title || cat.name}
            </h1>
            <p className="site-lead mt-4 text-base sm:text-lg">{intro}</p>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <CategoryPdfCta
              categorySlug={cat.slug}
              categoryName={cat.name}
              whatsappNumber={whatsappNumber}
            />
            <Link
              href={publicLocalePath("/products", loc)}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0D727D] hover:text-[#0B1F3A]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              All 7 categories
            </Link>
          </div>
        </div>
      </section>

      <section className="section-shell py-10 sm:py-14">
        <Suspense fallback={null}>
          <ProductsClient
            products={products}
            fixedCategory={cat.slug}
            locale={loc}
            whatsappNumber={whatsappNumber}
            turnstileSiteKey={settings?.turnstile_site_key}
          />
        </Suspense>
        {products.length === 0 ? (
          <div className="glass-card border border-[#0B1F3A]/10 p-8 text-sm text-[#42546b]">
            No published products are currently listed in {cat.name}.{" "}
            <Link
              href={publicLocalePath("/contact", loc)}
              className="font-semibold text-[#0D727D] underline underline-offset-4"
            >
              Contact our team
            </Link>{" "}
            for the current range.
          </div>
        ) : null}
      </section>
    </div>
  );
}
