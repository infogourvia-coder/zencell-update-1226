"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prismadb } from "@/lib/prisma";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { writeAuditLog } from "@/lib/audit-log";
import {
  BUSINESS_TIMEZONE_SETTING_KEY,
  DEFAULT_BUSINESS_TIMEZONE,
  isValidTimeZone,
  normalizeTimeZone,
} from "@/lib/business-time";
import { describeDatabaseError, isMissingSchemaError } from "@/lib/prisma-errors";

const updateTimezoneSchema = z.object({
  timeZone: z
    .string()
    .trim()
    .min(1, "Timezone is required")
    .max(80)
    .refine((tz) => isValidTimeZone(tz), {
      message: "Enter a valid IANA timezone (e.g. Asia/Kolkata, UTC).",
    }),
});

export async function getBusinessTimezoneSetting(): Promise<{
  state: "ok" | "migrationRequired" | "error";
  timeZone: string;
  errorMessage?: string;
}> {
  try {
    await requireRole(["admin"]);
  } catch (e) {
    if (e instanceof AuthenticationError) {
      return { state: "error", timeZone: DEFAULT_BUSINESS_TIMEZONE, errorMessage: "Unauthorized" };
    }
    if (e instanceof AuthorizationError) {
      return { state: "error", timeZone: DEFAULT_BUSINESS_TIMEZONE, errorMessage: "Forbidden" };
    }
    throw e;
  }

  try {
    const row = await prismadb.crm_SystemSettings.findUnique({
      where: { key: BUSINESS_TIMEZONE_SETTING_KEY },
      select: { value: true },
    });
    return {
      state: "ok",
      timeZone: normalizeTimeZone(row?.value),
    };
  } catch (err) {
    if (isMissingSchemaError(err)) {
      return {
        state: "migrationRequired",
        timeZone: DEFAULT_BUSINESS_TIMEZONE,
        errorMessage: "crm_SystemSettings table is not migrated yet.",
      };
    }
    console.error("[GET_BUSINESS_TIMEZONE_SETTING]", err);
    return {
      state: "error",
      timeZone: DEFAULT_BUSINESS_TIMEZONE,
      errorMessage: describeDatabaseError(err, "Unable to load business timezone"),
    };
  }
}

export async function updateBusinessTimezoneSetting(raw: { timeZone: string }): Promise<{
  ok: boolean;
  timeZone?: string;
  error?: string;
}> {
  let actor;
  try {
    actor = await requireRole(["admin"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return { ok: false, error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { ok: false, error: "Forbidden" };
    throw e;
  }

  const parsed = updateTimezoneSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message || "Invalid timezone" };
  }

  const nextTz = parsed.data.timeZone;

  try {
    const existing = await prismadb.crm_SystemSettings.findUnique({
      where: { key: BUSINESS_TIMEZONE_SETTING_KEY },
      select: { value: true },
    });

    await prismadb.crm_SystemSettings.upsert({
      where: { key: BUSINESS_TIMEZONE_SETTING_KEY },
      create: { key: BUSINESS_TIMEZONE_SETTING_KEY, value: nextTz },
      update: { value: nextTz },
    });

    await writeAuditLog({
      entityType: "system_setting",
      entityId: actor.id,
      action: existing ? "updated" : "created",
      changes: [
        {
          field: BUSINESS_TIMEZONE_SETTING_KEY,
          old: existing?.value ?? DEFAULT_BUSINESS_TIMEZONE,
          new: nextTz,
        },
      ],
      userId: actor.id,
    });

    revalidatePath("/[locale]/(routes)/admin/health", "page");
    revalidatePath("/[locale]/(routes)/admin/settings", "page");
    revalidatePath("/[locale]/(routes)/dashboard", "page");
    return { ok: true, timeZone: nextTz };
  } catch (err) {
    console.error("[UPDATE_BUSINESS_TIMEZONE_SETTING]", err);
    return { ok: false, error: describeDatabaseError(err, "Failed to save business timezone") };
  }
}
