import "server-only";
import type { Metadata } from "next";
import { getPublishedPageBySlug, getPublishedSiteSettings } from "@/actions/cms/public";
import { pickLocalizedText, type CmsLocale } from "@/lib/cms-locale";
import { canonicalUrl } from "@/lib/site-contact";

export async function buildCmsPageMetadata(
  slug: string,
  locale: string,
  fallback: { title: string; description?: string }
): Promise<Metadata> {
  const loc: CmsLocale = locale === "hi" ? "hi" : "en";
  const [page, settings] = await Promise.all([
    getPublishedPageBySlug(slug).catch(() => null),
    getPublishedSiteSettings().catch(() => null),
  ]);

  const title = page
    ? pickLocalizedText(page.seo_title_en || page.title_en, page.seo_title_hi || page.title_hi, loc) || fallback.title
    : fallback.title;
  const fullTitle = title.includes("ZenCell") ? title : `${title} | ZenCell Healthcare`;
  const description =
    (page ? pickLocalizedText(page.seo_desc_en, page.seo_desc_hi, loc) : "") || fallback.description || undefined;
  const ogImage = page?.og_image || settings?.default_og_image || undefined;

  const path = slug === "home" ? "/" : `/${slug}`;
  return {
    title: fullTitle,
    description,
    alternates: {
      canonical: canonicalUrl(path, loc),
    },
    openGraph: {
      title: fullTitle,
      description,
      ...(ogImage ? { images: [{ url: ogImage }] } : {}),
    },
  };
}
