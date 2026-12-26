"use server";
import { z } from "zod";
import { prismadb } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";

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

const upsertSchema = z.object({
  id: z.string().uuid().optional(),
  state: z.string().trim().min(1).max(100),
  district: z.string().trim().max(100).optional().nullable(),
  status: z.enum(["AVAILABLE", "RESERVED", "ALLOTTED"]).default("AVAILABLE"),
  partner_name: z.string().trim().max(200).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
});

export async function listTerritories() {
  const denied = await ensureAdmin();
  if (denied) return { error: denied.error, data: [] as any[] };
  const rows = await prismadb.crm_Territories.findMany({
    orderBy: [{ state: "asc" }, { district: "asc" }],
  });
  return { data: rows };
}

export async function upsertTerritory(raw: unknown) {
  const denied = await ensureAdmin();
  if (denied) return denied;
  const parsed = upsertSchema.safeParse(raw);
  if (!parsed.success) return { error: "Invalid territory data" };
  const d = parsed.data;
  const district = (d.district ?? "").trim() || null;
  try {
    if (d.id) {
      const row = await prismadb.crm_Territories.update({
        where: { id: d.id },
        data: {
          state: d.state.trim(),
          district,
          status: d.status,
          partner_name: d.partner_name?.trim() || null,
          notes: d.notes?.trim() || null,
        },
      });
      revalidatePath("/[locale]/(routes)/admin/territories", "page");
      return { data: row };
    }
    const row = await prismadb.crm_Territories.upsert({
      where: { state_district: { state: d.state.trim(), district: district as any } },
      create: {
        v: 0,
        state: d.state.trim(),
        district,
        status: d.status,
        partner_name: d.partner_name?.trim() || null,
        notes: d.notes?.trim() || null,
      },
      update: {
        status: d.status,
        partner_name: d.partner_name?.trim() || null,
        notes: d.notes?.trim() || null,
      },
    });
    revalidatePath("/[locale]/(routes)/admin/territories", "page");
    return { data: row };
  } catch (error) {
    console.error("[UPSERT_TERRITORY]", error);
    return { error: "Failed to save territory" };
  }
}

export async function deleteTerritory(id: string) {
  const denied = await ensureAdmin();
  if (denied) return denied;
  try {
    await prismadb.crm_Territories.delete({ where: { id } });
    revalidatePath("/[locale]/(routes)/admin/territories", "page");
    return { ok: true };
  } catch (error) {
    console.error("[DELETE_TERRITORY]", error);
    return { error: "Failed to delete territory" };
  }
}

export async function checkTerritoryAvailability(raw: unknown) {
  // Public-safe: returns only status label, never partner name.
  const schema = z.object({
    state: z.string().trim().min(1).max(100),
    district: z.string().trim().max(100).optional().nullable(),
  });
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "State is required" as const };
  const state = parsed.data.state.trim();
  const district = (parsed.data.district ?? "").trim() || null;
  try {
    const rows = await prismadb.crm_Territories.findMany({
      where: {
        state: { equals: state, mode: "insensitive" },
        ...(district ? { district: { equals: district, mode: "insensitive" } } : {}),
      },
      select: { status: true },
      take: 10,
    });
    if (rows.length === 0) {
      return { ok: true as const, availability: "Available" as const, message: "This area appears available. Our team will confirm after review." };
    }
    const anyAllotted = rows.some((r) => r.status === "ALLOTTED");
    const anyReserved = rows.some((r) => r.status === "RESERVED");
    if (anyAllotted) {
      return { ok: true as const, availability: "Please contact us" as const, message: "This area may not be open. Please contact us to discuss options." };
    }
    if (anyReserved) {
      return { ok: true as const, availability: "Please contact us" as const, message: "This area is currently reserved. Please contact us for the latest status." };
    }
    return { ok: true as const, availability: "Available" as const, message: "This area appears available. Our team will confirm after review." };
  } catch (error) {
    console.error("[CHECK_TERRITORY]", error);
    return { ok: false as const, error: "Unable to check territory right now" };
  }
}
