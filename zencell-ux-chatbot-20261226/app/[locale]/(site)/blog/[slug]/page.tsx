import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getPublishedBlogPostBySlug } from "@/actions/cms/public";
import { getPostBySlugForPreview } from "@/actions/cms/posts";
import { getSession } from "@/lib/auth-server";
import { prismadb } from "@/lib/prisma";
import { looksLikeHtml, sanitizeCmsHtml } from "@/lib/cms/sanitize";
import { pickLocalizedText, type CmsLocale } from "@/lib/cms-locale";
import { canonicalUrl, publicLocalePath } from "@/lib/site-contact";

async function canPreview(): Promise<boolean> {
  const session = await getSession();
  const userId = session?.user?.id;
  if (!userId) return false;
  const dbUser = await prismadb.users.findUnique({ where: { id: userId }, select: { role: true, active: true } });
  if (!dbUser || dbUser.active === false) return false;
  return dbUser.role === "admin" || dbUser.role === "manager";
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
  const post = isPreview
    ? await getPostBySlugForPreview(slug).catch(() => null)
    : await getPublishedBlogPostBySlug(slug).catch(() => null);
  if (!post) return { title: "Blog | ZenCell Healthcare" };
  const title = pickLocalizedText(post.seo_title_en, post.seo_title_hi, loc) || pickLocalizedText(post.title_en, post.title_hi, loc) || "Blog";
  const description = pickLocalizedText(post.seo_desc_en, post.seo_desc_hi, loc) || pickLocalizedText(post.excerpt_en, post.excerpt_hi, loc) || undefined;
  return {
    title: `${title} | ZenCell Healthcare`,
    description,
    alternates: { canonical: canonicalUrl(`/blog/${slug}`, loc) },
  };
}

export default async function BlogPostPage({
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
  const post = isPreview
    ? await getPostBySlugForPreview(slug)
    : await getPublishedBlogPostBySlug(slug);
  if (!post) notFound();
  const title = pickLocalizedText(post.title_en, post.title_hi, loc) || post.slug;
  const excerpt = pickLocalizedText(post.excerpt_en, post.excerpt_hi, loc);
  const body = pickLocalizedText(post.body_en, post.body_hi, loc);
  const safeHtml = body && looksLikeHtml(body) ? sanitizeCmsHtml(body) : null;

  return (
    <div className="bg-background">
      {isPreview ? (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-900">
          Preview mode — unpublished/draft blog post may be shown.
        </div>
      ) : null}
      <section className="border-b border-border/60 bg-muted/30">
        <div className="section-shell py-10 sm:py-14">
          <Link href={publicLocalePath("/blog", loc)} className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-primary">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {loc === "hi" ? "ब्लॉग पर वापस" : "Back to blog"}
          </Link>
          <div className="mt-6 max-w-3xl">
            <p className="eyebrow">{post.published_at ? new Date(post.published_at).toLocaleDateString(loc === "hi" ? "hi-IN" : "en-IN", { dateStyle: "long" }) : "ZenCell Healthcare"}</p>
            <h1 className="display-heading mt-4">{title}</h1>
            {excerpt && <p className="lead-copy mt-6">{excerpt}</p>}
          </div>
        </div>
      </section>

      <section className="section-shell py-12 sm:py-16">
        <article className="surface-card mx-auto max-w-3xl p-6 sm:p-8">
          {safeHtml ? (
            <div className="prose prose-slate max-w-none text-sm leading-8 sm:text-base" dangerouslySetInnerHTML={{ __html: safeHtml }} />
          ) : body ? (
            <div className="whitespace-pre-line text-sm leading-8 text-muted-foreground sm:text-base">{body}</div>
          ) : (
            <p className="text-sm leading-7 text-muted-foreground">{loc === "hi" ? "इस पोस्ट में सामग्री उपलब्ध नहीं है।" : "No content available for this post."}</p>
          )}
        </article>
      </section>
    </div>
  );
}
