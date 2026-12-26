import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublishedPageBySlug, getPublishedSiteSettings } from "@/actions/cms/public";
import { getPageBySlugForPreview } from "@/actions/cms/pages";
import { PageSectionsRenderer } from "@/components/cms/PageSectionsRenderer";
import { pickLocalizedText, type CmsLocale } from "@/lib/cms-locale";
import { getSession } from "@/lib/auth-server";
import { prismadb } from "@/lib/prisma";

async function canPreview(): Promise<boolean> {
  const session = await getSession();
  const userId = session?.user?.id;
  if (!userId) return false;
  const dbUser = await prismadb.users.findUnique({ where: { id: userId }, select: { role: true, active: true } });
  if (!dbUser || dbUser.active === false) return false;
  const role = dbUser.role as string | undefined;
  return role === "admin" || role === "manager";
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ preview?: string }>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const sp = await searchParams;
  const loc: CmsLocale = locale === "hi" ? "hi" : "en";
  const isPreview = sp?.preview === "1" && (await canPreview());
  const [page, settings] = await Promise.all([
    isPreview ? getPageBySlugForPreview(slug).catch(() => null) : getPublishedPageBySlug(slug).catch(() => null),
    getPublishedSiteSettings().catch(() => null),
  ]);
  if (!page) return { title: "Page | ZenCell Healthcare" };
  const title = pickLocalizedText(page.seo_title_en || page.title_en, page.seo_title_hi || page.title_hi, loc) || "ZenCell Healthcare";
  const fullTitle = `${title} | ZenCell Healthcare`;
  const description = pickLocalizedText(page.seo_desc_en, page.seo_desc_hi, loc) || undefined;
  const ogImage = page.og_image || settings?.default_og_image || undefined;
  return {
    title: fullTitle,
    description,
    openGraph: {
      title: fullTitle,
      description,
      ...(ogImage ? { images: [{ url: ogImage }] } : {}),
    },
  };
}

export default async function CmsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ preview?: string }>;
}) {
  const { locale, slug } = await params;
  const sp = await searchParams;
  const loc: CmsLocale = locale === "hi" ? "hi" : "en";
  const isPreview = sp?.preview === "1" && (await canPreview());
  const [page, settings] = await Promise.all([
    isPreview
      ? getPageBySlugForPreview(slug).catch(() => null)
      : getPublishedPageBySlug(slug).catch(() => null),
    getPublishedSiteSettings().catch(() => null),
  ]);
  if (!page) notFound();
  // In preview mode, render even disabled sections? keep enabled-only for safety/consistency.
  const sections = (page.sections || []).slice().sort((a: any, b: any) => (a.order ?? 0) - (b.order ?? 0));
  const title = pickLocalizedText(page.title_en, page.title_hi, loc);

  return (
    <div className="bg-background">
      {isPreview ? (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-900">
          Preview mode — unpublished/draft content may be shown.
        </div>
      ) : null}
      {sections.length > 0 ? (
        <PageSectionsRenderer sections={sections as any} locale={loc} turnstileSiteKey={settings?.turnstile_site_key} />
      ) : (
        <section className="border-b border-border/60 bg-muted/30">
          <div className="section-shell section-pad">
            <p className="eyebrow">ZenCell Healthcare</p>
            <h1 className="display-heading mt-4">{title || page.slug}</h1>
          </div>
        </section>
      )}
    </div>
  );
}
