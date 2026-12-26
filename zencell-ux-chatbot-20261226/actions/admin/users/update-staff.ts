"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prismadb } from "@/lib/prisma";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { writeAuditLog } from "@/lib/audit-log";
import { normalizeWhatsAppNumber, STAFF_DEPARTMENTS } from "@/lib/staff";

const updateStaffSchema = z.object({
  userId: z.string().uuid("Invalid user ID"),
  name: z.string().trim().min(1, "Name is required").max(150).optional(),
  whatsapp_number: z.string().max(40).optional().nullable(),
  department: z.enum(STAFF_DEPARTMENTS).optional().nullable(),
  designation: z.string().trim().max(120).optional().nullable(),
  reports_to: z.string().uuid("Invalid manager ID").optional().nullable().or(z.literal("")),
  active: z.boolean().optional(),
  whatsapp_consent: z.boolean().optional(),
});

export type UpdateStaffInput = z.input<typeof updateStaffSchema>;

export async function updateStaffDetails(raw: UpdateStaffInput) {
  let actor;
  try {
    actor = await requireRole(["admin"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { error: "Forbidden" };
    throw e;
  }

  const parsed = updateStaffSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid staff details" };
  }

  const data = parsed.data;
  const reportsTo = data.reports_to ? data.reports_to : null;
  if (reportsTo && reportsTo === data.userId) {
    return { error: "A staff member cannot report to themselves." };
  }

  const normPhone = normalizeWhatsAppNumber(data.whatsapp_number);
  if (!normPhone.ok) {
    return { error: normPhone.error };
  }

  try {
    const existing = await prismadb.users.findUnique({
      where: { id: data.userId },
      select: {
        id: true,
        whatsapp_consent: true,
        whatsapp_consent_at: true,
        active: true,
        userStatus: true,
      },
    });
    if (!existing) {
      return { error: "User not found" };
    }

    if (normPhone.value) {
      const duplicate = await prismadb.users.findFirst({
        where: {
          whatsapp_number: normPhone.value,
          id: { not: data.userId },
        },
        select: { id: true, name: true, email: true },
      });
      if (duplicate) {
        return {
          error: `WhatsApp number ${normPhone.value} is already assigned to ${duplicate.name || duplicate.email}.`,
        };
      }
    }

    if (reportsTo) {
      const mgr = await prismadb.users.findUnique({
        where: { id: reportsTo },
        select: { id: true },
      });
      if (!mgr) {
        return { error: "Selected reporting manager was not found." };
      }
    }

    const patch: Record<string, unknown> = {};
    if (data.name !== undefined) patch.name = data.name;
    if (data.whatsapp_number !== undefined) patch.whatsapp_number = normPhone.value;
    if (data.department !== undefined) patch.department = data.department;
    if (data.designation !== undefined) patch.designation = data.designation || null;
    if (data.reports_to !== undefined) patch.reports_to = reportsTo;
    if (data.active !== undefined) {
      patch.active = data.active;
      patch.userStatus = data.active ? "ACTIVE" : "INACTIVE";
    }
    if (data.whatsapp_consent !== undefined) {
      patch.whatsapp_consent = data.whatsapp_consent;
      if (data.whatsapp_consent && !existing.whatsapp_consent) {
        patch.whatsapp_consent_at = new Date();
      } else if (!data.whatsapp_consent) {
        patch.whatsapp_consent_at = null;
      }
    }

    const updated = await prismadb.users.update({
      where: { id: data.userId },
      data: patch,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        whatsapp_number: true,
        department: true,
        designation: true,
        reports_to: true,
        active: true,
        userStatus: true,
        whatsapp_consent: true,
        whatsapp_consent_at: true,
      },
    });

    // If deactivated, revoke active sessions immediately.
    if (data.active === false) {
      await prismadb.session.deleteMany({ where: { userId: data.userId } });
    }

    await writeAuditLog({
      entityType: "user",
      entityId: data.userId,
      action: "updated",
      changes: null,
      userId: actor.id,
    }).catch((err) => console.error("[STAFF_AUDIT_LOG_FAILED]", err));

    revalidatePath("/[locale]/(routes)/admin/users", "page");
    revalidatePath("/[locale]/(routes)/employees", "page");
    return { ok: true, data: updated };
  } catch (err) {
    console.error("[UPDATE_STAFF_DETAILS]", err);
    return { error: "Failed to update staff details" };
  }
}
