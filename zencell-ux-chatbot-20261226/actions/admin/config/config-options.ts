"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prismadb } from "@/lib/prisma";
import { requireAuthenticated, requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { writeAuditLog } from "@/lib/audit-log";
import { describeDatabaseError, isMissingSchemaError } from "@/lib/prisma-errors";

const upsertOptionSchema = z.object({
  id: z.string().uuid().optional(),
  category: z.string().trim().min(1).max(60).regex(/^[a-z0-9_]+$/),
  code: z.string().trim().min(1, "Code is required").max(60).regex(/^[A-Za-z0-9_-]+$/),
  label: z.string().trim().min(1, "Label is required").max(120),
  description: z.string().trim().max(400).optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).max(9999).default(0),
  color: z.string().trim().max(30).optional().nullable(),
  isDefault: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export async function listConfigOptions(
  category: string,
  opts?: { includeInactive?: boolean }
) {
  try {
    await requireAuthenticated();
  } catch (e) {
    if (e instanceof AuthenticationError) return { state: "error" as const, data: [], error: "Unauthorized" };
    throw e;
  }

  try {
    const data = await prismadb.crm_ConfigOptions.findMany({
      where: {
        category,
        ...(opts?.includeInactive ? {} : { isActive: true }),
      },
      orderBy: [{ sortOrder: "asc" }, { label: "asc" }],
    });
    return { state: "ok" as const, data };
  } catch (err) {
    if (isMissingSchemaError(err)) {
      return { state: "migrationRequired" as const, data: [] };
    }
    console.error("[LIST_CONFIG_OPTIONS]", err);
    return { state: "error" as const, data: [], error: describeDatabaseError(err, "Unable to load options") };
  }
}

export async function upsertConfigOption(raw: z.input<typeof upsertOptionSchema>) {
  let actor;
  try {
    actor = await requireRole(["admin"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return { ok: false as const, error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { ok: false as const, error: "Forbidden" };
    throw e;
  }

  const parsed = upsertOptionSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid option" };
  }

  const d = parsed.data;
  try {
    const row = await prismadb.$transaction(async (tx) => {
      if (d.isDefault) {
        await tx.crm_ConfigOptions.updateMany({
          where: { category: d.category, isDefault: true },
          data: { isDefault: false },
        });
      }
      if (d.id) {
        return tx.crm_ConfigOptions.update({
          where: { id: d.id },
          data: {
            code: d.code,
            label: d.label,
            description: d.description || null,
            sortOrder: d.sortOrder,
            color: d.color || null,
            isDefault: d.isDefault,
            isActive: d.isActive,
            updatedBy: actor.id,
          },
        });
      }
      return tx.crm_ConfigOptions.create({
        data: {
          category: d.category,
          code: d.code,
          label: d.label,
          description: d.description || null,
          sortOrder: d.sortOrder,
          color: d.color || null,
          isDefault: d.isDefault,
          isActive: d.isActive,
          createdBy: actor.id,
          updatedBy: actor.id,
        },
      });
    });

    await writeAuditLog({
      entityType: "config_option",
      entityId: row.id,
      action: d.id ? "updated" : "created",
      changes: [{ field: "label", old: null, new: d.label }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/admin/config", "page");
    return { ok: true as const, data: row };
  } catch (err) {
    console.error("[UPSERT_CONFIG_OPTION]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to save option") };
  }
}

export async function setConfigOptionActive(id: string, isActive: boolean) {
  let actor;
  try {
    actor = await requireRole(["admin"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return { ok: false as const, error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { ok: false as const, error: "Forbidden" };
    throw e;
  }

  try {
    const existing = await prismadb.crm_ConfigOptions.findUnique({ where: { id } });
    if (!existing) return { ok: false as const, error: "Option not found" };
    if (existing.isSystem && !isActive) {
      return { ok: false as const, error: "System options cannot be deactivated." };
    }
    const updated = await prismadb.crm_ConfigOptions.update({
      where: { id },
      data: { isActive, updatedBy: actor.id },
    });
    await writeAuditLog({
      entityType: "config_option",
      entityId: id,
      action: "updated",
      changes: [{ field: "isActive", old: existing.isActive, new: isActive }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/admin/config", "page");
    return { ok: true as const, data: updated };
  } catch (err) {
    console.error("[SET_CONFIG_OPTION_ACTIVE]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to update option status") };
  }
}

export async function deleteConfigOption(id: string, inUseCount: number = 0) {
  let actor;
  try {
    actor = await requireRole(["admin"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return { ok: false as const, error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { ok: false as const, error: "Forbidden" };
    throw e;
  }

  try {
    const existing = await prismadb.crm_ConfigOptions.findUnique({ where: { id } });
    if (!existing) return { ok: false as const, error: "Option not found" };
    if (existing.isSystem) {
      return { ok: false as const, error: "System options cannot be deleted. Deactivate instead if permitted." };
    }
    if (inUseCount > 0) {
      return {
        ok: false as const,
        error: "This option is already in use and cannot be deleted. Deactivate it instead.",
      };
    }
    await prismadb.crm_ConfigOptions.delete({ where: { id } });
    await writeAuditLog({
      entityType: "config_option",
      entityId: id,
      action: "deleted",
      changes: [{ field: "code", old: existing.code, new: null }],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/admin/config", "page");
    return { ok: true as const };
  } catch (err) {
    console.error("[DELETE_CONFIG_OPTION]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to delete option") };
  }
}
