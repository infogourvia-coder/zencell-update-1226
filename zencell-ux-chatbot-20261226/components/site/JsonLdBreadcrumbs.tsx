import { canonicalUrl } from "@/lib/site-contact";

export type BreadcrumbItem = {
  name: string;
  href: string;
};

export function JsonLdBreadcrumbs({
  items,
  locale = "en",
}: {
  items: BreadcrumbItem[];
  locale?: string;
}) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: canonicalUrl(item.href, locale),
    })),
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}
