"use server";
import { prismadb } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { writeAuditLog } from "@/lib/audit-log";
import { sanitizeCmsUrl, sanitizeSectionContent } from "@/lib/cms/sanitize";
import { z } from "zod";

function revalidatePublicCmsSlug(slug: string) {
  const cleanSlug = slug.trim().toLowerCase().replace(/^\/+/, "");
  if (cleanSlug === "home") {
    revalidatePath("/en", "page");
    revalidatePath("/hi", "page");
  } else {
    revalidatePath(`/en/${cleanSlug}`, "page");
    revalidatePath(`/hi/${cleanSlug}`, "page");
  }
  revalidatePath("/[locale]/(site)", "layout");
  revalidatePath("/sitemap.xml");
  revalidatePath("/[locale]/(routes)/admin/website/pages", "page");
}

async function ensureEditor() {
  try {
    const actor = await requireRole(["admin", "manager"]);
    const user = await prismadb.users.findUnique({ where: { id: actor.id }, select: { active: true } });
    if (user?.active === false) return null;
    return actor;
  }
  catch (e) { if (e instanceof AuthenticationError || e instanceof AuthorizationError) return null; throw e; }
}
async function ensureAdmin() {
  try {
    const actor = await requireRole(["admin"]);
    const user = await prismadb.users.findUnique({ where: { id: actor.id }, select: { active: true } });
    if (user?.active === false) return null;
    return actor;
  }
  catch (e) { if (e instanceof AuthenticationError || e instanceof AuthorizationError) return null; throw e; }
}

export async function listPages() {
  return prismadb.web_Pages.findMany({ include: { sections: { orderBy: { order: "asc" } } }, orderBy: { updatedAt: "desc" } });
}
export async function getPage(id: string) {
  return prismadb.web_Pages.findUnique({ where: { id }, include: { sections: { orderBy: { order: "asc" } }, versions: { orderBy: { createdAt: "desc" }, take: 10 } } });
}

export async function getPageBySlugForPreview(slug: string) {
  const actor = await ensureEditor();
  if (!actor) return null;
  return prismadb.web_Pages.findUnique({
    where: { slug: slug.trim().toLowerCase() },
    include: { sections: { orderBy: { order: "asc" } } },
  });
}

export async function listPageVersions(pageId: string) {
  const actor = await ensureEditor();
  if (!actor) return { error: "Unauthorized" as const };
  try {
    const rows = await prismadb.web_PageVersions.findMany({
      where: { page_id: pageId },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, createdAt: true, note: true, createdBy: true },
    });
    return { data: rows };
  } catch (error) {
    console.error("[LIST_PAGE_VERSIONS]", error);
    return { error: "Failed to load versions" as const };
  }
}

export async function rollbackPageVersion(pageId: string, versionId: string) {
  const actor = await ensureAdmin();
  if (!actor) return { error: "Admin role required to rollback" as const };
  try {
    const version = await prismadb.web_PageVersions.findFirst({ where: { id: versionId, page_id: pageId } });
    if (!version?.snapshot || typeof version.snapshot !== "object") return { error: "Version snapshot not found" as const };
    const snap = version.snapshot as Record<string, unknown>;
    const slug = typeof snap.slug === "string" ? snap.slug : null;
    if (!slug) return { error: "Snapshot is missing page slug" as const };

    const sections = Array.isArray(snap.sections) ? (snap.sections as Array<Record<string, unknown>>) : [];
    const restored = await prismadb.$transaction(async (tx) => {
      const page = await tx.web_Pages.update({
        where: { id: pageId },
        data: {
          slug: slug.toLowerCase(),
          title_en: (snap.title_en as string | null) ?? null,
          title_hi: (snap.title_hi as string | null) ?? null,
          seo_title_en: (snap.seo_title_en as string | null) ?? null,
          seo_title_hi: (snap.seo_title_hi as string | null) ?? null,
          seo_desc_en: (snap.seo_desc_en as string | null) ?? null,
          seo_desc_hi: (snap.seo_desc_hi as string | null) ?? null,
          status: "DRAFT",
          published_at: null,
          updatedBy: actor.id,
        },
      });
      await tx.web_PageSections.deleteMany({ where: { page_id: pageId } });
      if (sections.length) {
        await tx.web_PageSections.createMany({
          data: sections.map((s, i) => ({
            page_id: pageId,
            type: typeof s.type === "string" ? s.type : "rich_text",
            order: typeof s.order === "number" ? s.order : i,
            enabled: typeof s.enabled === "boolean" ? s.enabled : true,
            content: (s.content as any) ?? {},
          })),
        });
      }
      const full = await tx.web_Pages.findUnique({ where: { id: pageId }, include: { sections: { orderBy: { order: "asc" } } } });
      await tx.web_PageVersions.create({
        data: { page_id: pageId, snapshot: full as any, createdBy: actor.id, note: "Rollback restore" },
      });
      return full;
    });

    await writeAuditLog({ entityType: "web_page", entityId: pageId, action: "updated", changes: { rollbackFromVersionId: versionId } as any, userId: actor.id });
    revalidatePath("/[locale]/(site)", "layout");
    revalidatePath("/[locale]/(routes)/admin/website/pages", "page");
    return { data: restored };
  } catch (error) {
    console.error("[ROLLBACK_PAGE_VERSION]", error);
    return { error: "Failed to rollback page" as const };
  }
}

const sectionSchema = z.object({
  id: z.string().uuid().optional(),
  type: z.string().min(1).max(50),
  order: z.number().int().min(0).max(9999).default(0),
  enabled: z.boolean().default(true),
  content: z.any().optional(),
});
const pageSchema = z.object({
  id: z.string().uuid().optional(),
  slug: z.string().trim().min(1).max(200),
  title_en: z.string().trim().max(200).optional().nullable(),
  title_hi: z.string().trim().max(200).optional().nullable(),
  seo_title_en: z.string().trim().max(200).optional().nullable(),
  seo_title_hi: z.string().trim().max(200).optional().nullable(),
  seo_desc_en: z.string().trim().max(500).optional().nullable(),
  seo_desc_hi: z.string().trim().max(500).optional().nullable(),
  og_image: z.string().trim().max(1000).optional().nullable().or(z.literal("")),
  status: z.enum(["DRAFT", "PUBLISHED"]).optional(),
  sections: z.array(sectionSchema).default([]),
});
const clean = (v?: string | null) => { const s = (v ?? "").trim(); return s ? s : null; };

export async function upsertPage(raw: unknown) {
  const actor = await ensureEditor();
  if (!actor) return { error: "Unauthorized" };
  const parsed = pageSchema.safeParse(raw);
  if (!parsed.success) return { error: "Invalid page data" };
  const d = parsed.data;
  // editors cannot publish directly
  const status = d.status === "PUBLISHED" ? (actor.role === "admin" ? "PUBLISHED" : "DRAFT") : (d.status ?? "DRAFT");
  try {
    const base = {
      slug: d.slug.trim().toLowerCase(),
      title_en: clean(d.title_en), title_hi: clean(d.title_hi),
      seo_title_en: clean(d.seo_title_en), seo_title_hi: clean(d.seo_title_hi),
      seo_desc_en: clean(d.seo_desc_en), seo_desc_hi: clean(d.seo_desc_hi),
      og_image: clean(sanitizeCmsUrl(d.og_image)),
      status: status as any,
      updatedBy: actor.id,
      ...(status === "PUBLISHED" ? { published_at: new Date() } : {}),
    };
    const safeSections = d.sections.map((s, i) => ({
      type: s.type,
      order: s.order ?? i,
      enabled: s.enabled ?? true,
      content: (sanitizeSectionContent(s.content ?? {}) as any),
    }));
    let page;
    if (d.id) {
      page = await prismadb.web_Pages.update({ where: { id: d.id }, data: base });
      // replace sections simply
      await prismadb.web_PageSections.deleteMany({ where: { page_id: d.id } });
      if (safeSections.length) {
        await prismadb.web_PageSections.createMany({ data: safeSections.map((s) => ({ page_id: d.id!, ...s })) });
      }
    } else {
      page = await prismadb.web_Pages.create({
        data: { ...base, createdBy: actor.id, sections: { create: safeSections } },
      });
    }
    if (status === "PUBLISHED") {
      const full = await prismadb.web_Pages.findUnique({ where: { id: page.id }, include: { sections: true } });
      await prismadb.web_PageVersions.create({ data: { page_id: page.id, snapshot: full as any, createdBy: actor.id, note: "Publish" } });
    }
    await writeAuditLog({ entityType: "web_page", entityId: page.id, action: d.id ? (status === "PUBLISHED" ? "published" : "updated") : "created", changes: null, userId: actor.id });
    revalidatePublicCmsSlug(page.slug);
    return { data: page };
  } catch (error) {
    console.error("[UPSERT_PAGE]", error);
    return { error: "Failed to save page" };
  }
}

export async function publishPage(id: string, publish: boolean) {
  const actor = await ensureAdmin();
  if (!actor) return { error: "Admin role required to publish" };
  try {
    const page = await prismadb.web_Pages.update({ where: { id }, data: { status: publish ? "PUBLISHED" : "DRAFT", published_at: publish ? new Date() : null, updatedBy: actor.id } });
    if (publish) {
      const full = await prismadb.web_Pages.findUnique({ where: { id }, include: { sections: { orderBy: { order: "asc" } } } });
      await prismadb.web_PageVersions.create({ data: { page_id: id, snapshot: full as any, createdBy: actor.id, note: "Publish toggle" } });
    }
    await writeAuditLog({ entityType: "web_page", entityId: id, action: publish ? "published" : "unpublished", changes: null, userId: actor.id });
    revalidatePublicCmsSlug(page.slug);
    return { data: page };
  } catch (error) {
    console.error("[PUBLISH_PAGE]", error);
    return { error: "Failed to publish page" };
  }
}

export async function deletePage(id: string) {
  const actor = await ensureAdmin();
  if (!actor) return { error: "Admin role required to delete pages" };
  try {
    const existing = await prismadb.web_Pages.findUnique({ where: { id }, select: { id: true, slug: true } });
    if (!existing) return { error: "Page not found" };
    await prismadb.web_Pages.delete({ where: { id } });
    await writeAuditLog({ entityType: "web_page", entityId: id, action: "deleted", changes: [{ field: "slug", old: existing.slug, new: null }], userId: actor.id });
    revalidatePublicCmsSlug(existing.slug);
    return { ok: true };
  } catch (error) {
    console.error("[DELETE_PAGE]", error);
    return { error: "Failed to delete page" };
  }
}

export async function seedInitialWebsitePages() {
  const actor = await ensureAdmin();
  if (!actor) return { error: "Admin role required" };

  try {
    const { INITIAL_CMS_SEED_PAGES } = await import("@/lib/cms-defaults");
    let created = 0;
    for (const def of INITIAL_CMS_SEED_PAGES) {
      const exists = await prismadb.web_Pages.findUnique({
        where: { slug: def.slug },
        select: { id: true },
      });
      if (exists) continue;
      await prismadb.web_Pages.create({
        data: {
          slug: def.slug,
          title_en: def.title_en,
          title_hi: def.title_hi,
          seo_title_en: def.seo_title_en,
          seo_desc_en: def.seo_desc_en,
          status: "DRAFT",
          createdBy: actor.id,
          updatedBy: actor.id,
          sections: {
            create: def.sections.map((s) => ({
              type: s.type,
              order: s.order,
              enabled: s.enabled,
              content: s.content as any,
            })),
          },
        },
      });
      created++;
    }
    revalidatePath("/[locale]/(routes)/admin/website/pages", "page");
    return { ok: true, created };
  } catch (error) {
    console.error("[SEED_INITIAL_CMS_PAGES]", error);
    return { error: "Failed to seed initial pages" };
  }
}
