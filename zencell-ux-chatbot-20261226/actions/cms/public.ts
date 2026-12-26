import "server-only";
import { prismadb } from "@/lib/prisma";
import { PUBLIC_PRODUCT_DETAIL_SELECT, PUBLIC_PRODUCT_LIST_SELECT } from "@/lib/catalogue";

export type PublicProductListItem = {
  id: string;
  code: string | null;
  name: string;
  slug: string | null;
  generic_name: string | null;
  short_description: string | null;
  dosage_form: string | null;
  strength: string | null;
  pack_size: string | null;
  brand_name: string | null;
  therapeutic_category: string | null;
  category_slug: string | null;
  composition: string | null;
  packaging: string | null;
  veterinary: boolean;
  exportOnly: boolean;
  featuredRank: number | null;
  image: string | null;
  website_images: string[];
  seoTitle: string | null;
  seoDescription: string | null;
  category: { name: string } | null;
};

export async function getPublishedSiteSettings() {
  return prismadb.web_SiteSettings.findUnique({ where: { key: "main" } });
}

/**
 * Public-safe list query: strictly returns ACTIVE + show_on_website + non-deleted rows.
 * Never selects remarks, draftReason, duplicateOf, or pricing fields.
 */
export async function getPublishedProducts(): Promise<PublicProductListItem[]> {
  const rows = await prismadb.crm_Products.findMany({
    where: {
      deletedAt: null,
      status: "ACTIVE",
      show_on_website: true,
      slug: { not: null },
    },
    orderBy: [{ featuredRank: { sort: "asc", nulls: "last" } }, { website_order: "asc" }, { name: "asc" }],
    select: PUBLIC_PRODUCT_LIST_SELECT,
  });
  return rows;
}

/**
 * Public-safe detail query: strictly returns ACTIVE + show_on_website + non-deleted rows.
 * Never selects remarks, draftReason, duplicateOf, or pricing fields.
 */
export async function getPublishedProductBySlug(slug: string) {
  return prismadb.crm_Products.findFirst({
    where: {
      deletedAt: null,
      status: "ACTIVE",
      show_on_website: true,
      slug,
    },
    select: PUBLIC_PRODUCT_DETAIL_SELECT,
  });
}

export async function getPublishedProductByCategoryAndSlug(categorySlug: string, slug: string) {
  return prismadb.crm_Products.findFirst({
    where: {
      deletedAt: null,
      status: "ACTIVE",
      show_on_website: true,
      category_slug: categorySlug,
      slug,
    },
    select: PUBLIC_PRODUCT_DETAIL_SELECT,
  });
}

export async function getPublishedProductsByCategory(categorySlug: string): Promise<PublicProductListItem[]> {
  return prismadb.crm_Products.findMany({
    where: {
      deletedAt: null,
      status: "ACTIVE",
      show_on_website: true,
      category_slug: categorySlug,
      slug: { not: null },
    },
    orderBy: [{ featuredRank: { sort: "asc", nulls: "last" } }, { name: "asc" }],
    select: PUBLIC_PRODUCT_LIST_SELECT,
  });
}

export async function getPublishedCategoryCounts(): Promise<Record<string, number>> {
  const rows = await prismadb.crm_Products.groupBy({
    by: ["category_slug"],
    where: {
      deletedAt: null,
      status: "ACTIVE",
      show_on_website: true,
      category_slug: { not: null },
    },
    _count: { _all: true },
  });
  const counts: Record<string, number> = {};
  for (const r of rows) {
    if (r.category_slug) counts[r.category_slug] = r._count._all;
  }
  return counts;
}

export async function getFeaturedTopProducts(limit = 30): Promise<PublicProductListItem[]> {
  return prismadb.crm_Products.findMany({
    where: {
      deletedAt: null,
      status: "ACTIVE",
      show_on_website: true,
      slug: { not: null },
      featuredRank: { not: null },
    },
    orderBy: [{ featuredRank: "asc" }, { name: "asc" }],
    take: limit,
    select: PUBLIC_PRODUCT_LIST_SELECT,
  });
}

export async function getRelatedPublishedProducts(
  categorySlug: string,
  excludeId: string,
  limit = 4
): Promise<PublicProductListItem[]> {
  return prismadb.crm_Products.findMany({
    where: {
      deletedAt: null,
      status: "ACTIVE",
      show_on_website: true,
      category_slug: categorySlug,
      id: { not: excludeId },
      slug: { not: null },
    },
    orderBy: [{ featuredRank: { sort: "asc", nulls: "last" } }, { name: "asc" }],
    take: limit,
    select: PUBLIC_PRODUCT_LIST_SELECT,
  });
}

export async function getPublishedBlogPosts() {
  return prismadb.web_BlogPosts.findMany({
    where: { status: "PUBLISHED" },
    orderBy: [{ published_at: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      slug: true,
      title_en: true,
      title_hi: true,
      excerpt_en: true,
      excerpt_hi: true,
      cover_image_key: true,
      published_at: true,
      updatedAt: true,
    },
  });
}

export async function getPublishedBlogPostBySlug(slug: string) {
  return prismadb.web_BlogPosts.findFirst({
    where: { slug, status: "PUBLISHED" },
    select: {
      id: true,
      slug: true,
      title_en: true,
      title_hi: true,
      seo_title_en: true,
      seo_title_hi: true,
      seo_desc_en: true,
      seo_desc_hi: true,
      excerpt_en: true,
      excerpt_hi: true,
      body_en: true,
      body_hi: true,
      cover_image_key: true,
      published_at: true,
      updatedAt: true,
    },
  });
}

export async function getPublishedFaqs(pageSlug?: string) {
  return prismadb.web_Faqs.findMany({
    where: { is_published: true, ...(pageSlug ? { page_slug: pageSlug } : {}) },
    orderBy: [{ order: "asc" }, { id: "asc" }],
    select: {
      id: true,
      page_slug: true,
      question_en: true,
      question_hi: true,
      answer_en: true,
      answer_hi: true,
      order: true,
    },
  });
}

export async function getPublishedPageBySlug(slug: string) {
  return prismadb.web_Pages.findFirst({
    where: { slug, status: "PUBLISHED" },
    include: { sections: { where: { enabled: true }, orderBy: { order: "asc" } } },
  });
}

export async function getPublishedLandingPage(slug: string) {
  return prismadb.web_LandingPages.findFirst({
    where: { slug, status: "PUBLISHED" },
  });
}
