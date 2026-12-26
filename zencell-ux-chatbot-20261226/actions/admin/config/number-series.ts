"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prismadb } from "@/lib/prisma";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { writeAuditLog } from "@/lib/audit-log";
import { DEFAULT_NUMBER_SERIES, NUMBER_SERIES_KEYS } from "@/lib/number-series-pure";
import { describeDatabaseError, isMissingSchemaError } from "@/lib/prisma-errors";

const updateSchema = z.object({
  key: z.enum(NUMBER_SERIES_KEYS),
  prefix: z
    .string()
    .trim()
    .min(1, "Prefix is required")
    .max(12)
    .regex(/^[A-Z0-9-]+$/, "Use uppercase letters, digits, or hyphens only"),
  resetPolicy: z.enum(["YEARLY", "NONE"]),
  padding: z.coerce.number().int().min(2).max(10),
  isActive: z.boolean(),
});

export async function listNumberSeries() {
  try {
    await requireRole(["admin"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return { state: "error" as const, data: [], error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { state: "error" as const, data: [], error: "Forbidden" };
    throw e;
  }

  try {
    const rows = await prismadb.crm_NumberSeries.findMany({ orderBy: { key: "asc" } });
    const rowMap = new Map(rows.map((r) => [r.key, r]));
    const data = NUMBER_SERIES_KEYS.map((key) => {
      const existing = rowMap.get(key);
      const def = DEFAULT_NUMBER_SERIES[key];
      return {
        key,
        label: def.label,
        prefix: existing?.prefix ?? def.prefix,
        resetPolicy: (existing?.resetPolicy === "NONE" ? "NONE" : "YEARLY") as "YEARLY" | "NONE",
        padding: existing?.padding ?? def.padding,
        currentYear: existing?.currentYear ?? null,
        lastNumber: existing?.lastNumber ?? 0,
        isActive: existing?.isActive ?? true,
      };
    });
    return { state: "ok" as const, data };
  } catch (err) {
    if (isMissingSchemaError(err)) {
      return { state: "migrationRequired" as const, data: [] };
    }
    console.error("[LIST_NUMBER_SERIES]", err);
    return { state: "error" as const, data: [], error: describeDatabaseError(err, "Unable to load number series") };
  }
}

export async function updateNumberSeries(raw: z.input<typeof updateSchema>) {
  let actor;
  try {
    actor = await requireRole(["admin"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return { ok: false as const, error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { ok: false as const, error: "Forbidden" };
    throw e;
  }

  const parsed = updateSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid number series settings" };
  }

  const d = parsed.data;
  try {
    const existing = await prismadb.crm_NumberSeries.findUnique({ where: { key: d.key } });
    await prismadb.crm_NumberSeries.upsert({
      where: { key: d.key },
      create: {
        key: d.key,
        prefix: d.prefix,
        resetPolicy: d.resetPolicy,
        padding: d.padding,
        isActive: d.isActive,
        updatedBy: actor.id,
      },
      update: {
        prefix: d.prefix,
        resetPolicy: d.resetPolicy,
        padding: d.padding,
        isActive: d.isActive,
        updatedBy: actor.id,
      },
    });
    await writeAuditLog({
      entityType: "number_series",
      entityId: actor.id,
      action: existing ? "updated" : "created",
      changes: [
        { field: `${d.key}.prefix`, old: existing?.prefix ?? null, new: d.prefix },
        { field: `${d.key}.resetPolicy`, old: existing?.resetPolicy ?? null, new: d.resetPolicy },
        { field: `${d.key}.padding`, old: existing?.padding ?? null, new: d.padding },
      ],
      userId: actor.id,
    });
    revalidatePath("/[locale]/(routes)/admin/config", "page");
    return { ok: true as const };
  } catch (err) {
    console.error("[UPDATE_NUMBER_SERIES]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to update number series") };
  }
}
