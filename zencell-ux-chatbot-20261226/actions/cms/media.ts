"use server";
import { prismadb } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { writeAuditLog } from "@/lib/audit-log";
import { z } from "zod";

async function ensureEditor() {
  try { return await requireRole(["admin", "manager"]); }
  catch (e) { if (e instanceof AuthenticationError || e instanceof AuthorizationError) return null; throw e; }
}
const clean = (v?: string | null) => { const s = (v ?? "").trim(); return s ? s : null; };

export async function listMedia() { return prismadb.web_Media.findMany({ orderBy: { createdAt: "desc" }, take: 200 }); }

const schema = z.object({
  key: z.string().trim().min(1).max(500),
  url: z.string().trim().max(2000).optional().nullable(),
  file_name: z.string().trim().max(255).optional().nullable(),
  mime_type: z.string().trim().max(200).optional().nullable(),
  size: z.number().int().positive().max(50_000_000).optional().nullable(),
  alt_en: z.string().trim().min(1, "Alt text (English) is required").max(300),
  alt_hi: z.string().trim().max(300).optional().nullable(),
});

export async function createMediaRecord(raw: unknown) {
  const actor = await ensureEditor(); if (!actor) return { error: "Unauthorized" };
  const parsed = schema.safeParse(raw); if (!parsed.success) return { error: parsed.error.issues[0]?.message || "Invalid media metadata" };
  const d = parsed.data;
  try {
    const row = await prismadb.web_Media.create({ data: { key: d.key, url: clean(d.url), file_name: clean(d.file_name), mime_type: clean(d.mime_type), size: d.size ?? null, alt_en: clean(d.alt_en), alt_hi: clean(d.alt_hi), uploadedBy: actor.id } });
    await writeAuditLog({ entityType: "web_media", entityId: row.id, action: "created", changes: null, userId: actor.id });
    revalidatePath("/[locale]/(routes)/admin/website/media", "page");
    return { data: row };
  } catch (error) { console.error("[CREATE_MEDIA]", error); return { error: "Failed to save media record" }; }
}

export async function deleteMedia(id: string) {
  const actor = await ensureEditor(); if (!actor) return { error: "Unauthorized" };
  const mediaId = String(id || "").trim();
  if (!mediaId) return { error: "Missing media id" };
  try {
    const existing = await prismadb.web_Media.findUnique({ where: { id: mediaId } });
    if (!existing) return { error: "Media not found" };
    await prismadb.web_Media.delete({ where: { id: mediaId } });
    await writeAuditLog({ entityType: "web_media", entityId: mediaId, action: "deleted", changes: null, userId: actor.id });
    revalidatePath("/[locale]/(routes)/admin/website/media", "page");
    return { ok: true };
  } catch (error) {
    console.error("[DELETE_MEDIA]", error);
    return { error: "Failed to delete media record" };
  }
}
