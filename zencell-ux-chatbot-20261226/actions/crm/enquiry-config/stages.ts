"use server";
import { z } from "zod";
import { prismadb } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { DEFAULT_ENQUIRY_STAGES, ENQUIRY_TYPES, type EnquiryType } from "@/lib/enquiries";
import { ensureDefaultStages } from "@/lib/enquiries/server";

async function ensureAdmin() {
  try {
    await requireRole(["admin"]);
    return null;
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { error: "Forbidden" };
    throw e;
  }
}

export async function getEnquiryStages(type: EnquiryType) {
  await ensureDefaultStages(type);
  return prismadb.crm_EnquiryStages.findMany({
    where: { type },
    orderBy: [{ order: "asc" }, { createdAt: "asc" }],
  });
}

export async function listAllEnquiryStages() {
  const denied = await ensureAdmin();
  if (denied) return { error: denied.error, data: [] as any[] };
  for (const t of ENQUIRY_TYPES) await ensureDefaultStages(t);
  const rows = await prismadb.crm_EnquiryStages.findMany({
    orderBy: [{ type: "asc" }, { order: "asc" }],
  });
  return { data: rows };
}

const upsertSchema = z.object({
  id: z.string().uuid().optional(),
  type: z.enum(ENQUIRY_TYPES),
  name: z.string().trim().min(1).max(120),
  order: z.number().int().min(0).max(9999).default(0),
  is_default: z.boolean().default(false),
  is_active: z.boolean().default(true),
});

export async function upsertEnquiryStage(raw: unknown) {
  const denied = await ensureAdmin();
  if (denied) return denied;
  const parsed = upsertSchema.safeParse(raw);
  if (!parsed.success) return { error: "Invalid stage" };
  const d = parsed.data;
  try {
    const row = d.id
      ? await prismadb.crm_EnquiryStages.update({
          where: { id: d.id },
          data: { name: d.name, order: d.order, is_default: d.is_default, is_active: d.is_active },
        })
      : await prismadb.crm_EnquiryStages.create({
          data: { type: d.type, name: d.name, order: d.order, is_default: d.is_default, is_active: d.is_active },
        });
    if (d.is_default) {
      await prismadb.crm_EnquiryStages.updateMany({
        where: { type: d.type, id: { not: row.id } },
        data: { is_default: false },
      });
    }
    revalidatePath("/[locale]/(routes)/admin/enquiry-settings", "page");
    return { data: row };
  } catch (error) {
    console.error("[UPSERT_ENQUIRY_STAGE]", error);
    return { error: "Failed to save stage" };
  }
}

export async function deleteEnquiryStage(id: string) {
  const denied = await ensureAdmin();
  if (denied) return denied;
  try {
    await prismadb.crm_EnquiryStages.delete({ where: { id } });
    revalidatePath("/[locale]/(routes)/admin/enquiry-settings", "page");
    return { ok: true };
  } catch (error) {
    console.error("[DELETE_ENQUIRY_STAGE]", error);
    return { error: "Failed to delete stage" };
  }
}

export async function resetDefaultStages(type: EnquiryType) {
  const denied = await ensureAdmin();
  if (denied) return denied;
  const defaults = DEFAULT_ENQUIRY_STAGES[type];
  try {
    await prismadb.$transaction(async (tx) => {
      await tx.crm_EnquiryStages.deleteMany({ where: { type } });
      await tx.crm_EnquiryStages.createMany({
        data: defaults.map((name, idx) => ({ type, name, order: idx, is_default: idx === 0, is_active: true })),
      });
    });
    revalidatePath("/[locale]/(routes)/admin/enquiry-settings", "page");
    return { ok: true };
  } catch (error) {
    console.error("[RESET_ENQUIRY_STAGES]", error);
    return { error: "Failed to reset stages" };
  }
}
