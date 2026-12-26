"use server";
import { prismadb } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { writeAuditLog } from "@/lib/audit-log";
import { sanitizeCmsHtml, sanitizeCmsUrl } from "@/lib/cms/sanitize";
import { z } from "zod";

function revalidatePublicPost(slug: string) {
  const cleanSlug = slug.trim().toLowerCase();
  revalidatePath(`/en/blog/${cleanSlug}`, "page");
  revalidatePath(`/hi/blog/${cleanSlug}`, "page");
  revalidatePath("/[locale]/(site)/blog", "page");
  revalidatePath("/sitemap.xml");
  revalidatePath("/[locale]/(routes)/admin/website/blog", "page");
}

async function ensureEditor() {
  try {
    const actor = await requireRole(["admin", "manager"]);
    const user = await prismadb.users.findUnique({ where: { id: actor.id }, select: { active: true } });
    if (user?.active === false) return null;
    return actor;
  } catch (e) { if (e instanceof AuthenticationError || e instanceof AuthorizationError) return null; throw e; }
}
async function ensureAdmin() {
  try {
    const actor = await requireRole(["admin"]);
    const user = await prismadb.users.findUnique({ where: { id: actor.id }, select: { active: true } });
    if (user?.active === false) return null;
    return actor;
  } catch (e) { if (e instanceof AuthenticationError || e instanceof AuthorizationError) return null; throw e; }
}
const clean = (v?: string | null) => { const s = (v ?? "").trim(); return s ? s : null; };

export async function listPosts() { return prismadb.web_BlogPosts.findMany({ orderBy: { updatedAt: "desc" } }); }

export async function getPostBySlugForPreview(slug: string) {
  const actor = await ensureEditor();
  if (!actor) return null;
  return prismadb.web_BlogPosts.findUnique({ where: { slug: slug.trim().toLowerCase() } });
}

const schema = z.object({
  id: z.string().uuid().optional(),
  slug: z.string().trim().min(1).max(200),
  title_en: z.string().trim().max(200).optional().nullable(),
  title_hi: z.string().trim().max(200).optional().nullable(),
  seo_title_en: z.string().trim().max(200).optional().nullable(),
  seo_title_hi: z.string().trim().max(200).optional().nullable(),
  excerpt_en: z.string().trim().max(1000).optional().nullable(),
  excerpt_hi: z.string().trim().max(1000).optional().nullable(),
  seo_desc_en: z.string().trim().max(1000).optional().nullable(),
  seo_desc_hi: z.string().trim().max(1000).optional().nullable(),
  body_en: z.string().trim().max(20000).optional().nullable(),
  body_hi: z.string().trim().max(20000).optional().nullable(),
  cover_image_key: z.string().trim().max(500).optional().nullable(),
  status: z.enum(["DRAFT", "PUBLISHED"]).optional(),
});

export async function upsertPost(raw: unknown) {
  const actor = await ensureEditor(); if (!actor) return { error: "Unauthorized" };
  const parsed = schema.safeParse(raw); if (!parsed.success) return { error: "Invalid post" };
  const d = parsed.data;
  const status = d.status === "PUBLISHED" ? (actor.role === "admin" ? "PUBLISHED" : "DRAFT") : (d.status ?? "DRAFT");
  try {
    const base = {
      slug: d.slug.trim().toLowerCase(),
      title_en: clean(d.title_en), title_hi: clean(d.title_hi),
      seo_title_en: clean(d.seo_title_en), seo_title_hi: clean(d.seo_title_hi),
      excerpt_en: clean(d.excerpt_en), excerpt_hi: clean(d.excerpt_hi),
      seo_desc_en: clean(d.seo_desc_en), seo_desc_hi: clean(d.seo_desc_hi),
      body_en: clean(sanitizeCmsHtml(d.body_en)),
      body_hi: clean(sanitizeCmsHtml(d.body_hi)),
      cover_image_key: (() => {
        const rawKey = clean(d.cover_image_key);
        if (!rawKey) return null;
        if (/^(javascript|vbscript|data):/i.test(rawKey)) return null;
        return sanitizeCmsUrl(rawKey) || rawKey;
      })(),
      status: status as any,
      ...(status === "PUBLISHED" ? { published_at: new Date() } : {}),
    };
    const row = d.id ? await prismadb.web_BlogPosts.update({ where: { id: d.id }, data: base }) : await prismadb.web_BlogPosts.create({ data: base });
    await writeAuditLog({ entityType: "web_post", entityId: row.id, action: d.id ? (status === "PUBLISHED" ? "published" : "updated") : "created", changes: null, userId: actor.id });
    revalidatePublicPost(row.slug);
    return { data: row };
  } catch (error) { console.error("[UPSERT_POST]", error); return { error: "Failed to save post" }; }
}
export async function publishPost(id: string, publish: boolean) {
  const actor = await ensureAdmin(); if (!actor) return { error: "Admin role required to publish" };
  try {
    const row = await prismadb.web_BlogPosts.update({ where: { id }, data: { status: publish ? "PUBLISHED" : "DRAFT", published_at: publish ? new Date() : null } });
    await writeAuditLog({ entityType: "web_post", entityId: id, action: publish ? "published" : "unpublished", changes: null, userId: actor.id });
    revalidatePublicPost(row.slug);
    return { data: row };
  } catch (error) { console.error("[PUBLISH_POST]", error); return { error: "Failed" }; }
}

export async function deletePost(id: string) {
  const actor = await ensureAdmin(); if (!actor) return { error: "Admin role required to delete posts" };
  try {
    const existing = await prismadb.web_BlogPosts.findUnique({ where: { id }, select: { id: true, slug: true } });
    if (!existing) return { error: "Post not found" };
    await prismadb.web_BlogPosts.delete({ where: { id } });
    await writeAuditLog({ entityType: "web_post", entityId: id, action: "deleted", changes: [{ field: "slug", old: existing.slug, new: null }], userId: actor.id });
    revalidatePublicPost(existing.slug);
    return { ok: true };
  } catch (error) { console.error("[DELETE_POST]", error); return { error: "Failed to delete post" }; }
}
