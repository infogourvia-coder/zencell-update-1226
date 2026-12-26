"use server";
import { prismadb } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { writeAuditLog } from "@/lib/audit-log";
import { z } from "zod";

async function ensureEditor() { try { return await requireRole(["admin", "manager"]); } catch (e) { if (e instanceof AuthenticationError || e instanceof AuthorizationError) return null; throw e; } }
async function ensureAdmin() { try { return await requireRole(["admin"]); } catch (e) { if (e instanceof AuthenticationError || e instanceof AuthorizationError) return null; throw e; } }

export async function listLandingPages() { return prismadb.web_LandingPages.findMany({ orderBy: { updatedAt: "desc" } }); }
export async function getLandingPage(id: string) { return prismadb.web_LandingPages.findUnique({ where: { id }, include: { versions: { orderBy: { createdAt: "desc" }, take: 10 } } }); }

export async function getLandingPageBySlugForPreview(slug: string) {
  const actor = await ensureEditor();
  if (!actor) return null;
  return prismadb.web_LandingPages.findUnique({ where: { slug: slug.trim().toLowerCase() } });
}

export async function listLandingPageVersions(landingPageId: string) {
  const actor = await ensureEditor();
  if (!actor) return { error: "Unauthorized" as const };
  try {
    const rows = await prismadb.web_PageVersions.findMany({
      where: { landing_page_id: landingPageId },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: { id: true, createdAt: true, note: true, createdBy: true },
    });
    return { data: rows };
  } catch (error) {
    console.error("[LIST_LANDING_PAGE_VERSIONS]", error);
    return { error: "Failed to load versions" as const };
  }
}

export async function rollbackLandingPageVersion(landingPageId: string, versionId: string) {
  const actor = await ensureAdmin();
  if (!actor) return { error: "Admin role required to rollback" as const };
  try {
    const version = await prismadb.web_PageVersions.findFirst({ where: { id: versionId, landing_page_id: landingPageId } });
    if (!version?.snapshot || typeof version.snapshot !== "object") return { error: "Version snapshot not found" as const };
    const snap = version.snapshot as Record<string, unknown>;
    const slug = typeof snap.slug === "string" ? snap.slug : null;
    if (!slug) return { error: "Snapshot is missing slug" as const };
    const restored = await prismadb.$transaction(async (tx) => {
      const row = await tx.web_LandingPages.update({
        where: { id: landingPageId },
        data: {
          slug: slug.toLowerCase(),
          title_en: (snap.title_en as string | null) ?? null,
          title_hi: (snap.title_hi as string | null) ?? null,
          seo_title_en: (snap.seo_title_en as string | null) ?? null,
          seo_title_hi: (snap.seo_title_hi as string | null) ?? null,
          seo_desc_en: (snap.seo_desc_en as string | null) ?? null,
          seo_desc_hi: (snap.seo_desc_hi as string | null) ?? null,
          template: (snap.template as string | null) ?? null,
          content: (snap.content as any) ?? {},
          status: "DRAFT",
          published_at: null,
        },
      });
      await tx.web_PageVersions.create({
        data: { landing_page_id: landingPageId, snapshot: row as any, createdBy: actor.id, note: "Rollback restore" },
      });
      return row;
    });
    await writeAuditLog({ entityType: "web_landing_page", entityId: landingPageId, action: "updated", changes: { rollbackFromVersionId: versionId } as any, userId: actor.id });
    revalidatePath("/[locale]/(site)", "layout");
    revalidatePath("/[locale]/(routes)/admin/website/landing-pages", "page");
    return { data: restored };
  } catch (error) {
    console.error("[ROLLBACK_LANDING_PAGE_VERSION]", error);
    return { error: "Failed to rollback landing page" as const };
  }
}

const schema = z.object({
  id: z.string().uuid().optional(),
  slug: z.string().trim().min(1).max(200),
  title_en: z.string().trim().max(200).optional().nullable(),
  title_hi: z.string().trim().max(200).optional().nullable(),
  seo_title_en: z.string().trim().max(200).optional().nullable(),
  seo_title_hi: z.string().trim().max(200).optional().nullable(),
  seo_desc_en: z.string().trim().max(500).optional().nullable(),
  seo_desc_hi: z.string().trim().max(500).optional().nullable(),
  template: z.string().trim().max(100).optional().nullable(),
  content: z.any().optional(),
  status: z.enum(["DRAFT", "PUBLISHED"]).optional(),
});
const clean = (v?: string | null) => { const s = (v ?? "").trim(); return s ? s : null; };

export async function upsertLandingPage(raw: unknown) {
  const actor = await ensureEditor(); if (!actor) return { error: "Unauthorized" };
  const parsed = schema.safeParse(raw); if (!parsed.success) return { error: "Invalid landing page data" };
  const d = parsed.data;
  const status = d.status === "PUBLISHED" ? (actor.role === "admin" ? "PUBLISHED" : "DRAFT") : (d.status ?? "DRAFT");
  try {
    const base = {
      slug: d.slug.trim().toLowerCase(), title_en: clean(d.title_en), title_hi: clean(d.title_hi),
      seo_title_en: clean(d.seo_title_en), seo_title_hi: clean(d.seo_title_hi),
      seo_desc_en: clean(d.seo_desc_en), seo_desc_hi: clean(d.seo_desc_hi),
      template: clean(d.template), content: d.content ?? {}, status: status as any,
      ...(status === "PUBLISHED" ? { published_at: new Date() } : {}),
    };
    const row = d.id ? await prismadb.web_LandingPages.update({ where: { id: d.id }, data: base }) : await prismadb.web_LandingPages.create({ data: base });
    if (status === "PUBLISHED") await prismadb.web_PageVersions.create({ data: { landing_page_id: row.id, snapshot: row as any, createdBy: actor.id, note: "Publish" } });
    await writeAuditLog({ entityType: "web_landing_page", entityId: row.id, action: d.id ? (status === "PUBLISHED" ? "published" : "updated") : "created", changes: null, userId: actor.id });
    revalidatePath("/[locale]/(site)", "layout");
    revalidatePath("/[locale]/(routes)/admin/website/landing-pages", "page");
    return { data: row };
  } catch (error) { console.error("[UPSERT_LANDING_PAGE]", error); return { error: "Failed to save landing page" }; }
}

export async function publishLandingPage(id: string, publish: boolean) {
  const actor = await ensureAdmin(); if (!actor) return { error: "Admin role required to publish" };
  try {
    const row = await prismadb.web_LandingPages.update({ where: { id }, data: { status: publish ? "PUBLISHED" : "DRAFT", published_at: publish ? new Date() : null } });
    if (publish) await prismadb.web_PageVersions.create({ data: { landing_page_id: id, snapshot: row as any, createdBy: actor.id, note: "Publish toggle" } });
    await writeAuditLog({ entityType: "web_landing_page", entityId: id, action: publish ? "published" : "unpublished", changes: null, userId: actor.id });
    revalidatePath("/[locale]/(site)", "layout");
    revalidatePath("/[locale]/(routes)/admin/website/landing-pages", "page");
    return { data: row };
  } catch (error) { console.error("[PUBLISH_LANDING_PAGE]", error); return { error: "Failed to publish landing page" }; }
}
