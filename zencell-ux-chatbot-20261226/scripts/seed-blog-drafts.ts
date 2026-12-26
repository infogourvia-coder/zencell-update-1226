import { PrismaClient } from "@prisma/client";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { DRAFT_BLOG_OUTLINES } from "../lib/blog-draft-outlines";

async function main() {
  if (!process.env.DATABASE_URL) {
    console.log(`Validated ${DRAFT_BLOG_OUTLINES.length} draft blog outlines (no DATABASE_URL connected).`);
    for (const o of DRAFT_BLOG_OUTLINES) {
      console.log(`  - [DRAFT] ${o.slug}: ${o.title_en}`);
    }
    return;
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });

  try {
    let created = 0;
    let skipped = 0;
    for (const post of DRAFT_BLOG_OUTLINES) {
      const existing = await prisma.web_BlogPosts.findUnique({
        where: { slug: post.slug },
        select: { id: true },
      });
      if (existing) {
        skipped++;
        continue;
      }
      await prisma.web_BlogPosts.create({
        data: {
          slug: post.slug,
          title_en: post.title_en,
          seo_title_en: post.seo_title_en,
          seo_desc_en: post.seo_desc_en,
          excerpt_en: post.excerpt_en,
          body_en: post.body_en,
          status: "DRAFT", // Never auto-publish
        },
      });
      created++;
    }
    console.log(`Blog draft seed complete: created=${created}, skipped=${skipped}`);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((err) => {
  console.error("[SEED_BLOG_DRAFTS_ERROR]", err);
  process.exit(1);
});
