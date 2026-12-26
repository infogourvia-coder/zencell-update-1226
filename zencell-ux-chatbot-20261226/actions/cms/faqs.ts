"use server";
import { prismadb } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { writeAuditLog } from "@/lib/audit-log";
import { z } from "zod";

async function ensureEditor() { try { return await requireRole(["admin", "manager"]); } catch (e) { if (e instanceof AuthenticationError || e instanceof AuthorizationError) return null; throw e; } }
const clean = (v?: string | null) => { const s = (v ?? "").trim(); return s ? s : null; };

export async function listFaqs() { return prismadb.web_Faqs.findMany({ orderBy: [{ page_slug: "asc" }, { order: "asc" }] }); }

const schema = z.object({
  id: z.string().uuid().optional(),
  page_slug: z.string().trim().max(200).optional().nullable(),
  question_en: z.string().trim().max(500).optional().nullable(),
  question_hi: z.string().trim().max(500).optional().nullable(),
  answer_en: z.string().trim().max(5000).optional().nullable(),
  answer_hi: z.string().trim().max(5000).optional().nullable(),
  order: z.number().int().min(0).max(9999).default(0),
  is_published: z.boolean().default(true),
});

export async function upsertFaq(raw: unknown) {
  const actor = await ensureEditor(); if (!actor) return { error: "Unauthorized" };
  const parsed = schema.safeParse(raw); if (!parsed.success) return { error: "Invalid FAQ" };
  const d = parsed.data;
  try {
    const base = { page_slug: clean(d.page_slug), question_en: clean(d.question_en), question_hi: clean(d.question_hi), answer_en: clean(d.answer_en), answer_hi: clean(d.answer_hi), order: d.order ?? 0, is_published: d.is_published ?? true };
    const row = d.id ? await prismadb.web_Faqs.update({ where: { id: d.id }, data: base }) : await prismadb.web_Faqs.create({ data: base });
    await writeAuditLog({ entityType: "web_faq", entityId: row.id, action: d.id ? "updated" : "created", changes: null, userId: actor.id });
    revalidatePath("/[locale]/(site)", "layout");
    revalidatePath("/[locale]/(routes)/admin/website/faqs", "page");
    return { data: row };
  } catch (error) { console.error("[UPSERT_FAQ]", error); return { error: "Failed to save FAQ" }; }
}
export async function deleteFaq(id: string) {
  const actor = await ensureEditor(); if (!actor) return { error: "Unauthorized" };
  try { await prismadb.web_Faqs.delete({ where: { id } }); await writeAuditLog({ entityType: "web_faq", entityId: id, action: "deleted", changes: null, userId: actor.id }); revalidatePath("/[locale]/(routes)/admin/website/faqs", "page"); return { ok: true }; }
  catch (error) { console.error("[DELETE_FAQ]", error); return { error: "Failed to delete FAQ" }; }
}
