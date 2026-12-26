import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getPublishedBlogPosts } from "@/actions/cms/public";
import { pickLocalizedText, type CmsLocale } from "@/lib/cms-locale";
import { canonicalUrl, publicLocalePath } from "@/lib/site-contact";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: "Blog | ZenCell Healthcare",
    description: "Updates and articles from ZenCell Healthcare.",
    alternates: {
      canonical: canonicalUrl("/blog", locale),
    },
  };
}

export default async function BlogPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const loc: CmsLocale = locale === "hi" ? "hi" : "en";
  const posts = await getPublishedBlogPosts().catch(() => []);

  return (
    <div className="bg-background">
      <section className="border-b border-border/60 bg-muted/30">
        <div className="section-shell section-pad">
          <div className="max-w-3xl">
            <p className="eyebrow">Blog</p>
            <h1 className="display-heading mt-4">{loc === "hi" ? "अपडेट और जानकारी" : "Updates & insights"}</h1>
            <p className="lead-copy mt-6">{loc === "hi" ? "ZenCell Healthcare से संबंधित व्यावसायिक अपडेट और लेख।" : "Business updates, articles, and practical information from ZenCell Healthcare."}</p>
          </div>
        </div>
      </section>

      <section className="section-shell section-pad">
        <div className="grid gap-5">
          {posts.length === 0 && (
            <div className="surface-card p-8 text-sm leading-7 text-muted-foreground">{loc === "hi" ? "अभी कोई पोस्ट प्रकाशित नहीं है।" : "No posts published yet."}</div>
          )}
          {posts.map((p) => {
            const title = pickLocalizedText(p.title_en, p.title_hi, loc) || p.slug;
            const excerpt = pickLocalizedText(p.excerpt_en, p.excerpt_hi, loc);
            return (
              <article key={p.id} className="surface-card p-6 sm:p-7">
                <div className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
                  {p.published_at ? new Date(p.published_at).toLocaleDateString(loc === "hi" ? "hi-IN" : "en-IN", { dateStyle: "medium" }) : ""}
                </div>
                <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight text-primary">
                  <Link href={publicLocalePath(`/blog/${p.slug}`, loc)} className="transition-colors hover:text-accent">{title}</Link>
                </h2>
                {excerpt && <p className="mt-3 max-w-3xl text-sm leading-7 text-muted-foreground">{excerpt}</p>}
                <Link href={publicLocalePath(`/blog/${p.slug}`, loc)} className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-accent underline decoration-accent/30 underline-offset-4">
                  {loc === "hi" ? "और पढ़ें" : "Read more"} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
