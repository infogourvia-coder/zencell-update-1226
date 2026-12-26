import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublishedLandingPage, getPublishedSiteSettings } from "@/actions/cms/public";
import { getLandingPageBySlugForPreview } from "@/actions/cms/landing-pages";
import { PageSectionsRenderer } from "@/components/cms/PageSectionsRenderer";
import { pickLocalizedText, type CmsLocale } from "@/lib/cms-locale";
import { getSession } from "@/lib/auth-server";
import { prismadb } from "@/lib/prisma";

async function canPreview(): Promise<boolean> {
  const session = await getSession();
  const userId = session?.user?.id;
  if (!userId) return false;
  const dbUser = await prismadb.users.findUnique({ where: { id: userId }, select: { role: true } });
  const role = dbUser?.role as string | undefined;
  return role === "admin" || role === "manager";
}

function extractSections(content: unknown): any[] {
  if (Array.isArray(content)) return content;
  if (content && typeof content === "object") {
    const obj = content as Record<string, unknown>;
    if (Array.isArray(obj.sections)) return obj.sections as any[];
  }
  return [];
}

function legacyHeroFromContent(content: unknown): { heading?: string; subheading?: string } | null {
  if (!content || typeof content !== "object" || Array.isArray(content)) return null;
  const obj = content as Record<string, unknown>;
  const hero = obj.hero;
  if (hero && typeof hero === "object" && !Array.isArray(hero)) {
    const h = hero as Record<string, unknown>;
    const heading = typeof h.heading === "string" ? h.heading : undefined;
    const subheading = typeof h.subheading === "string" ? h.subheading : undefined;
    if (heading || subheading) return { heading, subheading };
  }
  return null;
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
  const page = isPreview ? await getLandingPageBySlugForPreview(slug).catch(() => null) : await getPublishedLandingPage(slug).catch(() => null);
  if (!page) return { title: "Landing Page | Zencell Healthcare" };
  const title = pickLocalizedText(page.seo_title_en || page.title_en, page.seo_title_hi || page.title_hi, loc) || "Zencell Healthcare";
  const description = pickLocalizedText(page.seo_desc_en, page.seo_desc_hi, loc) || undefined;
  return { title: `${title} | Zencell Healthcare`, description };
}

export default async function CmsLandingPage({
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
    isPreview ? getLandingPageBySlugForPreview(slug) : getPublishedLandingPage(slug),
    getPublishedSiteSettings().catch(() => null),
  ]);
  if (!page) notFound();

  const sections = extractSections(page.content);
  const legacyHero = legacyHeroFromContent(page.content);
  const title = pickLocalizedText(page.title_en, page.title_hi, loc);
  const effectiveSections = sections.length > 0
    ? sections
    : (legacyHero ? [{ type: "hero", order: 0, enabled: true, content: { title: legacyHero.heading || title, subtitle: legacyHero.subheading || "" } }] : []);

  return (
    <div>
      {isPreview ? (
        <div className="border-b bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-800">
          Preview mode — unpublished/draft content may be shown.
        </div>
      ) : null}
      {effectiveSections.length > 0 ? (
        <PageSectionsRenderer sections={effectiveSections as any} locale={loc} turnstileSiteKey={settings?.turnstile_site_key} />
      ) : (
        <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
          <h1 className="text-3xl font-bold tracking-tight text-[#0b2a4a]">{title || page.slug}</h1>
        </div>
      )}
    </div>
  );
}
