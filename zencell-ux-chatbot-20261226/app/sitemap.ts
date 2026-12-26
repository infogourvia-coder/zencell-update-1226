import type { MetadataRoute } from "next";
import { prismadb } from "@/lib/prisma";
import { listPcdStates } from "@/lib/pcd-states";
import { CATALOGUE_CATEGORIES } from "@/lib/catalogue";
import { SITE_URL, canonicalUrl } from "@/lib/site-contact";

export const dynamic = "force-dynamic";

const staticPaths = [
  "",
  "/pcd-pharma-franchise",
  "/third-party-manufacturing",
  "/third-party-manufacturing-roorkee",
  "/veterinary-third-party-manufacturing",
  "/veterinary-pcd-franchise",
  "/medicated-soap-manufacturing",
  "/export",
  "/products",
  "/top-products",
  ...CATALOGUE_CATEGORIES.map((c) => `/products/${c.slug}`),
  "/about",
  "/quality-compliance",
  "/blog",
  "/contact",
  "/privacy-policy",
  "/terms",
  "/disclaimer",
  "/lp/pcd-pharma-franchise",
  "/lp/third-party-manufacturing",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [];
  const locales = ["en", "hi"] as const;

  // Read CMS state_content so sitemap ONLY includes indexable state pages with unique content.
  let stateContent: Record<string, any> = {};
  try {
    const settings = await prismadb.web_SiteSettings.findUnique({
      where: { key: "main" },
      select: { state_content: true },
    });
    stateContent = (settings?.state_content ?? {}) as Record<string, any>;
  } catch {
    stateContent = {};
  }

  for (const locale of locales) {
    for (const p of staticPaths) {
      entries.push({
        url: p === "" ? canonicalUrl("/", locale) : canonicalUrl(p, locale),
        lastModified: now,
        changeFrequency: p === "" ? "weekly" : "monthly",
        priority: p === "" ? 1 : p.startsWith("/lp/") ? 0.8 : 0.7,
      });
    }
    for (const s of listPcdStates()) {
      const entry = stateContent[s.slug];
      if (!entry?.indexable || !String(entry?.intro || "").trim()) continue;
      entries.push({
        url: canonicalUrl(`/pcd-pharma-franchise/${s.slug}`, locale),
        lastModified: now,
        changeFrequency: "monthly",
        priority: 0.7,
      });
    }
  }

  try {
    const [products, posts] = await Promise.all([
      prismadb.crm_Products.findMany({
        where: { deletedAt: null, status: "ACTIVE", show_on_website: true, slug: { not: null } },
        select: { slug: true, category_slug: true, updatedAt: true },
      }),
      prismadb.web_BlogPosts.findMany({
        where: { status: "PUBLISHED" },
        select: { slug: true, updatedAt: true, published_at: true },
      }),
    ]);

    for (const locale of locales) {
      for (const p of products) {
        if (!p.slug) continue;
        const cat = p.category_slug || "tablets";
        entries.push({
          url: canonicalUrl(`/products/${encodeURIComponent(cat)}/${encodeURIComponent(p.slug)}`, locale),
          lastModified: p.updatedAt,
          changeFrequency: "weekly",
          priority: 0.6,
        });
      }
      for (const post of posts) {
        entries.push({
          url: canonicalUrl(`/blog/${encodeURIComponent(post.slug)}`, locale),
          lastModified: post.updatedAt || post.published_at || now,
          changeFrequency: "monthly",
          priority: 0.5,
        });
      }
    }
  } catch (e) {
    console.error("[SITEMAP]", e);
  }

  // Ensure uniqueness and fallback safety
  const seen = new Set<string>();
  return entries.filter((entry) => {
    const url = entry.url || SITE_URL;
    if (seen.has(url)) return false;
    seen.add(url);
    return true;
  });
}
