"use server";
import { z } from "zod";
import { prismadb } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { ENQUIRY_TYPES } from "@/lib/enquiries";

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

const ruleSchema = z.object({
  id: z.string().uuid().optional(),
  type: z.enum(ENQUIRY_TYPES).optional().nullable(),
  state: z.string().trim().max(100).optional().nullable(),
  assignee_id: z.string().uuid(),
  is_active: z.boolean().default(true),
  priority: z.number().int().min(0).max(1000).default(0),
});

export async function listAssignmentRules() {
  const denied = await ensureAdmin();
  if (denied) return { error: denied.error, data: [] as any[] };
  const rows = await prismadb.crm_EnquiryAssignmentRules.findMany({
    orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
  });
  return { data: rows };
}

export async function upsertAssignmentRule(raw: unknown) {
  const denied = await ensureAdmin();
  if (denied) return denied;
  const parsed = ruleSchema.safeParse(raw);
  if (!parsed.success) return { error: "Invalid rule" };
  const d = parsed.data;
  try {
    const data = {
      type: d.type ?? null,
      state: d.state?.trim() || null,
      assignee_id: d.assignee_id,
      is_active: d.is_active,
      priority: d.priority,
    };
    const row = d.id
      ? await prismadb.crm_EnquiryAssignmentRules.update({ where: { id: d.id }, data })
      : await prismadb.crm_EnquiryAssignmentRules.create({ data });
    revalidatePath("/[locale]/(routes)/admin/enquiry-settings", "page");
    return { data: row };
  } catch (error) {
    console.error("[UPSERT_ASSIGNMENT_RULE]", error);
    return { error: "Failed to save rule" };
  }
}

export async function deleteAssignmentRule(id: string) {
  const denied = await ensureAdmin();
  if (denied) return denied;
  try {
    await prismadb.crm_EnquiryAssignmentRules.delete({ where: { id } });
    revalidatePath("/[locale]/(routes)/admin/enquiry-settings", "page");
    return { ok: true };
  } catch (error) {
    console.error("[DELETE_ASSIGNMENT_RULE]", error);
    return { error: "Failed to delete rule" };
  }
}
