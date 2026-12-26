import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getFeaturedTopProducts } from "@/actions/cms/public";
import { ProductCard } from "@/components/site/ProductCard";
import { canonicalUrl, publicLocalePath } from "@/lib/site-contact";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: "Top 30 Suggested Products | ZenCell Healthcare",
    description:
      "Explore a suggested shortlist of 30 formulations across tablets, capsules, liquids, external preparations, soaps, and veterinary care from Zencell Healthcare.",
    alternates: { canonical: canonicalUrl("/top-products", locale) },
  };
}

export default async function TopProductsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const loc = locale === "hi" ? "hi" : "en";
  const products = await getFeaturedTopProducts(30).catch(() => []);

  return (
    <div className="bg-[#F5F9FA]">
      <section className="clinical-hero-wash lab-grid-bg border-b border-[#0B1F3A]/8">
        <div className="section-shell py-12 sm:py-16">
          <div className="max-w-3xl">
            <p className="site-eyebrow">Curated Shortlist</p>
            <h1 className="site-heading mt-4 text-4xl font-semibold sm:text-5xl">
              Top 30 Suggested Products
            </h1>
            <p className="site-lead mt-4 text-base sm:text-lg">
              A suggested starting list of formulations for PCD franchise and third-party manufacturing enquiries (curated shortlist, not sales data).
            </p>
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href={publicLocalePath("/products", loc)} className="site-btn-secondary">
              Browse all 7 categories
            </Link>
            <Link href={publicLocalePath("/contact", loc)} className="site-btn-primary">
              Request full list
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <section className="section-shell py-10 sm:py-14">
        {products.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} locale={loc} />
            ))}
          </div>
        ) : (
          <div className="glass-card border border-[#0B1F3A]/10 p-8 text-sm text-[#42546b]">
            The suggested Top 30 shortlist is being updated.{" "}
            <Link
              href={publicLocalePath("/products", loc)}
              className="font-semibold text-[#0D727D] underline underline-offset-4"
            >
              Browse all products
            </Link>{" "}
            or{" "}
            <Link
              href={publicLocalePath("/contact", loc)}
              className="font-semibold text-[#0D727D] underline underline-offset-4"
            >
              contact our team
            </Link>
            .
          </div>
        )}
      </section>
    </div>
  );
}
