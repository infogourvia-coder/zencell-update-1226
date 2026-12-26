import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import {
  CATALOGUE_CATEGORY_MAP,
  getMockupAlt,
  getProductImageSrc,
} from "@/lib/catalogue";
import { publicLocalePath } from "@/lib/site-contact";
import { AddToQuoteButton } from "@/components/site/AddToQuoteButton";
import type { PublicProductListItem } from "@/actions/cms/public";

export function ProductCard({
  product,
  locale = "en",
}: {
  product: PublicProductListItem;
  locale?: "en" | "hi";
}) {
  const catSlug = product.category_slug || "tablets";
  const catLabel =
    CATALOGUE_CATEGORY_MAP.get(catSlug)?.name || product.category?.name || "Product";
  const href = product.slug
    ? publicLocalePath(`/products/${catSlug}/${product.slug}`, locale)
    : publicLocalePath(`/products/${catSlug}`, locale);
  const imgSrc = getProductImageSrc(product);

  return (
    <article className="glass-card group flex h-full flex-col overflow-hidden border border-[#0B1F3A]/10 transition-colors hover:border-[#12919E]/45">
      <Link href={href} className="relative block aspect-square w-full overflow-hidden bg-[#f2f7f8]">
        {imgSrc ? (
          <Image
            src={imgSrc}
            alt={getMockupAlt(product.name)}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full items-center justify-center p-6 text-center text-xs text-[#42546b]">
            {product.name}
          </div>
        )}
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#0D727D] shadow-sm backdrop-blur-sm">
            {catLabel}
          </span>
          {product.veterinary ? (
            <span className="rounded-full bg-[#B71C1C]/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
              Vet
            </span>
          ) : null}
          {product.exportOnly ? (
            <span className="rounded-full bg-[#0B1F3A]/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
              Export
            </span>
          ) : null}
        </div>
        {product.featuredRank != null ? (
          <span className="absolute right-3 top-3 rounded-full bg-[#C9A968] px-2 py-0.5 text-[10px] font-bold text-[#0B1F3A] shadow-sm">
            #{product.featuredRank}
          </span>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <Link href={href}>
          <h3 className="text-base font-semibold leading-snug text-[#0B1F3A] transition-colors group-hover:text-[#0D727D]">
            {product.name}
          </h3>
        </Link>
        {(product.strength || product.dosage_form) ? (
          <p className="mt-1.5 text-xs font-medium text-[#42546b]">
            {[product.strength, product.dosage_form].filter(Boolean).join(" · ")}
          </p>
        ) : null}
        <div className="mt-auto flex items-center justify-between gap-2 pt-4">
          <Link
            href={href}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D727D] hover:text-[#0B1F3A]"
          >
            View details
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
          <AddToQuoteButton
            variant="card"
            item={{
              id: product.id,
              code: product.code,
              name: product.name,
              strength: product.strength,
              dosageForm: product.dosage_form,
              categorySlug: product.category_slug,
            }}
          />
        </div>
      </div>
    </article>
  );
}
