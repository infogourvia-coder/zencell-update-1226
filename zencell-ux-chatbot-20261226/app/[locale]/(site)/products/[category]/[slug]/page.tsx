import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowRight, ChevronRight, MessageCircle } from "lucide-react";
import {
  getPublishedProductByCategoryAndSlug,
  getPublishedSiteSettings,
  getRelatedPublishedProducts,
} from "@/actions/cms/public";
import {
  CATALOGUE_CATEGORY_MAP,
  MOCKUP_PAGE_CAPTION,
  extractPharmacopoeia,
  getMockupAlt,
  getProductImageSrc,
} from "@/lib/catalogue";
import {
  DEFAULT_PUBLIC_PHONE_DISPLAY,
  SITE_URL,
  buildWhatsAppHref,
  canonicalUrl,
  publicLocalePath,
} from "@/lib/site-contact";
import { TrackedLink } from "@/components/site/TrackedLink";
import { AddToQuoteButton } from "@/components/site/AddToQuoteButton";
import { ProductCard } from "@/components/site/ProductCard";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; category: string; slug: string }>;
}): Promise<Metadata> {
  const { locale, category, slug } = await params;
  const product = await getPublishedProductByCategoryAndSlug(category, slug).catch(() => null);
  if (!product) return { title: "Product Not Found | ZenCell Healthcare" };

  const title = product.seoTitle || `${product.name} | ZenCell Healthcare`;
  const description =
    product.seoDescription ||
    product.short_description ||
    `${product.name}${product.strength ? ` (${product.strength})` : ""} — enquire for PCD franchise, third-party manufacturing, or export supply from Zencell Healthcare.`;
  const imgSrc = getProductImageSrc(product);

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl(`/products/${category}/${slug}`, locale),
    },
    openGraph: {
      title,
      description,
      ...(imgSrc
        ? {
            images: [
              {
                url: imgSrc.startsWith("http") ? imgSrc : `${SITE_URL}${imgSrc}`,
                width: 1200,
                height: 1200,
                alt: getMockupAlt(product.name),
              },
            ],
          }
        : {}),
    },
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ locale: string; category: string; slug: string }>;
}) {
  const { locale, category, slug } = await params;
  const loc = locale === "hi" ? "hi" : "en";
  const cat = CATALOGUE_CATEGORY_MAP.get(category);
  if (!cat) notFound();

  const product = await getPublishedProductByCategoryAndSlug(category, slug);
  // Drafts, deleted products, or mismatched categories strictly return 404.
  if (!product) notFound();

  const [related, settings] = await Promise.all([
    getRelatedPublishedProducts(cat.slug, product.id, 4).catch(() => []),
    getPublishedSiteSettings().catch(() => null),
  ]);

  const imgSrc = getProductImageSrc(product);
  const pharmacopoeia = extractPharmacopoeia(product.name, product.composition);
  const whatsappNumber = settings?.whatsapp || settings?.phone || DEFAULT_PUBLIC_PHONE_DISPLAY;
  const waText = `Hello Zencell Healthcare, I would like details and a quote for: ${product.name}${product.code ? ` (${product.code})` : ""}.`;
  const waHref = buildWhatsAppHref(whatsappNumber, waText);

  const specRows: Array<[string, string | null | undefined]> = [
    ["Composition", product.composition],
    ["Strength", product.strength],
    ["Dosage form", product.dosage_form],
    ["Pharmacopoeia", pharmacopoeia],
    ["Category", cat.name],
    ["Manufacturer", product.manufacturer],
    ["Licence reference", product.licenceRef],
    ["Pack size", product.pack_size],
    ["Brand name", product.brand_name],
  ];
  const visibleRows = specRows.filter(([, v]) => Boolean(v && String(v).trim()));

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: canonicalUrl("/", loc) },
      { "@type": "ListItem", position: 2, name: "Products", item: canonicalUrl("/products", loc) },
      { "@type": "ListItem", position: 3, name: cat.name, item: canonicalUrl(`/products/${cat.slug}`, loc) },
      { "@type": "ListItem", position: 4, name: product.name, item: canonicalUrl(`/products/${cat.slug}/${slug}`, loc) },
    ],
  };

  return (
    <div className="bg-[#F5F9FA]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <section className="clinical-hero-wash border-b border-[#0B1F3A]/8">
        <div className="section-shell py-8 sm:py-12">
          <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-1.5 text-xs text-[#42546b]">
            <Link href={publicLocalePath("/", loc)} className="hover:text-[#0D727D]">Home</Link>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            <Link href={publicLocalePath("/products", loc)} className="hover:text-[#0D727D]">Products</Link>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            <Link href={publicLocalePath(`/products/${cat.slug}`, loc)} className="hover:text-[#0D727D]">
              {cat.name}
            </Link>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="font-semibold text-[#0B1F3A]">{product.name}</span>
          </nav>

          <div className="grid gap-8 lg:grid-cols-[minmax(0,480px)_1fr] lg:items-start">
            {/* Mock-up image + required caption */}
            <figure className="glass-card-strong overflow-hidden p-3 sm:p-4">
              <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-[#f2f7f8]">
                {imgSrc ? (
                  <Image
                    src={imgSrc}
                    alt={getMockupAlt(product.name)}
                    fill
                    priority
                    sizes="(max-width: 1024px) 100vw, 480px"
                    className="object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center p-8 text-sm text-[#42546b]">
                    {product.name}
                  </div>
                )}
              </div>
              <figcaption className="mt-3 px-1 text-xs leading-5 text-[#42546b]">
                {MOCKUP_PAGE_CAPTION}
              </figcaption>
            </figure>

            {/* Product heading, badges, CTAs, specifications */}
            <div className="space-y-6">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={publicLocalePath(`/products/${cat.slug}`, loc)}
                    className="rounded-full bg-[#12919E]/12 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#0D727D]"
                  >
                    {cat.name}
                  </Link>
                  {product.veterinary ? (
                    <span className="rounded-full bg-[#B71C1C] px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-white">
                      For Veterinary Use Only — Not for Human Use
                    </span>
                  ) : null}
                  {product.exportOnly ? (
                    <span className="rounded-full bg-[#0B1F3A] px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-white">
                      For Export Only
                    </span>
                  ) : null}
                </div>

                {/* Short product name as H1 (never the composition) */}
                <h1 className="site-heading mt-4 text-3xl font-semibold sm:text-4xl">
                  {product.name}
                </h1>
                {product.code ? (
                  <p className="mt-2 font-mono text-xs text-[#42546b]">Code: {product.code}</p>
                ) : null}
              </div>

              <div className="flex flex-wrap gap-3">
                <TrackedLink
                  href={publicLocalePath(`/contact?product=${encodeURIComponent(product.name)}&type=PCD_FRANCHISE`, loc)}
                  eventName="quote_click"
                  eventParams={{ location: "product_detail", product: product.code || product.slug }}
                  className="site-btn-primary"
                >
                  Get Quote
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </TrackedLink>
                <AddToQuoteButton
                  variant="detail"
                  item={{
                    id: product.id,
                    code: product.code,
                    name: product.name,
                    strength: product.strength,
                    dosageForm: product.dosage_form,
                    categorySlug: product.category_slug,
                  }}
                />
                <TrackedLink
                  href={waHref}
                  target="_blank"
                  rel="noreferrer"
                  eventName="whatsapp_click"
                  eventParams={{ location: "product_detail", product: product.code || product.slug }}
                  className="site-btn-teal"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  WhatsApp Enquiry
                </TrackedLink>
              </div>

              <div className="glass-card-strong overflow-hidden">
                <div className="border-b border-[#0B1F3A]/8 bg-white/70 px-5 py-3.5">
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-[#0B1F3A]">
                    Product Specifications
                  </h2>
                </div>
                <table className="w-full text-sm">
                  <tbody className="divide-y divide-[#0B1F3A]/6">
                    {visibleRows.map(([label, val]) => (
                      <tr key={label}>
                        <th className="w-36 px-5 py-3.5 text-left align-top font-semibold text-[#0B1F3A] sm:w-44">
                          {label}
                        </th>
                        <td className="px-5 py-3.5 leading-6 text-[#334155]">{val}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p className="text-xs leading-5 text-[#42546b]">
                Product information is provided strictly for B2B business enquiry purposes. Final availability, packaging, and documentation are confirmed at order and subject to applicable regulations.
              </p>
            </div>
          </div>
        </div>
      </section>

      {related.length > 0 ? (
        <section className="section-shell py-12 sm:py-16">
          <div className="mb-6 flex items-end justify-between gap-4">
            <h2 className="site-heading text-2xl font-semibold sm:text-3xl">
              Related in {cat.name}
            </h2>
            <Link
              href={publicLocalePath(`/products/${cat.slug}`, loc)}
              className="text-sm font-semibold text-[#0D727D] hover:text-[#0B1F3A]"
            >
              View all
            </Link>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((r) => (
              <ProductCard key={r.id} product={r} locale={loc} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
