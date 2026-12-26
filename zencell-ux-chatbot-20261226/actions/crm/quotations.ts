"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prismadb } from "@/lib/prisma";
import { requirePermission, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { writeAuditLog } from "@/lib/audit-log";
import { nextSeriesNumber } from "@/lib/number-series";
import { computeQuotationTotals } from "@/lib/crm/pipeline";
import { serializeDecimals, serializeDecimalsList } from "@/lib/serialize-decimals";
import { describeDatabaseError, isMissingSchemaError } from "@/lib/prisma-errors";

const lineSchema = z.object({
  productId: z.string().uuid().optional().nullable().or(z.literal("")),
  description: z.string().trim().min(1, "Line description is required").max(500),
  quantity: z.coerce.number().positive("Quantity must be greater than 0"),
  unit: z.string().trim().max(40).optional().nullable(),
  unit_price: z.coerce.number().nonnegative("Unit price cannot be negative"),
  discount_pct: z.coerce.number().min(0).max(100).default(0),
  tax_pct: z.coerce.number().min(0).max(100).default(0),
});

const createQuotationSchema = z.object({
  accountId: z.string().uuid().optional().nullable().or(z.literal("")),
  contactId: z.string().uuid().optional().nullable().or(z.literal("")),
  source_opportunity_id: z.string().uuid().optional().nullable().or(z.literal("")),
  currency: z.string().trim().length(3).default("INR"),
  valid_until: z.string().optional().nullable(),
  follow_up_date: z.string().optional().nullable(),
  terms: z.string().trim().max(5000).optional().nullable(),
  notes: z.string().trim().max(5000).optional().nullable(),
  lines: z.array(lineSchema).min(1, "Add at least one line item"),
});

const updateQuotationSchema = createQuotationSchema.extend({
  id: z.string().uuid(),
  revision_note: z.string().trim().max(500).optional().nullable(),
});

const statusSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["DRAFT", "SENT", "ACCEPTED", "REJECTED", "EXPIRED"]),
  reason: z.string().trim().max(1000).optional().nullable(),
});

export async function listQuotations(filters?: { status?: string; search?: string }) {
  try {
    await requirePermission("quotations", "view");
  } catch (e) {
    if (e instanceof AuthenticationError) return { state: "error" as const, data: [], error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { state: "error" as const, data: [], error: "Forbidden" };
    throw e;
  }

  try {
    const where: any = {};
    if (filters?.status) where.status = filters.status;
    if (filters?.search?.trim()) {
      const q = filters.search.trim();
      where.OR = [
        { quotation_number: { contains: q, mode: "insensitive" } },
        { account: { name: { contains: q, mode: "insensitive" } } },
      ];
    }
    const rows = await prismadb.crm_Quotations.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        account: { select: { id: true, name: true } },
        assignee: { select: { id: true, name: true, email: true } },
        convertedOrder: { select: { id: true, order_number: true } },
        _count: { select: { lines: true, revisions: true } },
      },
      take: 200,
    });
    return { state: "ok" as const, data: serializeDecimalsList(rows) };
  } catch (err) {
    if (isMissingSchemaError(err)) return { state: "migrationRequired" as const, data: [] };
    console.error("[LIST_QUOTATIONS]", err);
    return { state: "error" as const, data: [], error: describeDatabaseError(err, "Unable to load quotations") };
  }
}

export async function getQuotation(id: string) {
  try {
    await requirePermission("quotations", "view");
  } catch (e) {
    if (e instanceof AuthenticationError) return { state: "error" as const, data: null, error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { state: "error" as const, data: null, error: "Forbidden" };
    throw e;
  }

  try {
    const row = await prismadb.crm_Quotations.findUnique({
      where: { id },
      include: {
        account: { select: { id: true, name: true, email: true, office_phone: true, billing_city: true, billing_state: true, gstin: true } },
        contact: { select: { id: true, first_name: true, last_name: true, email: true, mobile_phone: true } },
        opportunity: { select: { id: true, name: true } },
        assignee: { select: { id: true, name: true, email: true } },
        convertedOrder: { select: { id: true, order_number: true, status: true } },
        lines: { orderBy: { sort_order: "asc" } },
        revisions: { orderBy: { revision_number: "desc" } },
        statusHistory: { orderBy: { changed_at: "desc" } },
      },
    });
    return { state: "ok" as const, data: row ? serializeDecimals(row) : null };
  } catch (err) {
    if (isMissingSchemaError(err)) return { state: "migrationRequired" as const, data: null };
    console.error("[GET_QUOTATION]", err);
    return { state: "error" as const, data: null, error: describeDatabaseError(err, "Unable to load quotation") };
  }
}

export async function createQuotation(raw: z.input<typeof createQuotationSchema>) {
  let actor;
  try {
    actor = await requirePermission("quotations", "create");
  } catch (e) {
    if (e instanceof AuthenticationError) return { ok: false as const, error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { ok: false as const, error: "Forbidden" };
    throw e;
  }

  const parsed = createQuotationSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid quotation data" };
  }
  const d = parsed.data;
  const computed = computeQuotationTotals(d.lines);

  try {
    const created = await prismadb.$transaction(async (tx) => {
      const quotationNumber = await nextSeriesNumber("QUOTATION", { tx: tx as any });
      const q = await tx.crm_Quotations.create({
        data: {
          quotation_number: quotationNumber,
          revision_number: 1,
          status: "DRAFT",
          source_opportunity_id: d.source_opportunity_id || null,
          accountId: d.accountId || null,
          contactId: d.contactId || null,
          assigned_to: actor.id,
          currency: d.currency.toUpperCase(),
          valid_until: d.valid_until ? new Date(d.valid_until) : null,
          follow_up_date: d.follow_up_date ? new Date(d.follow_up_date) : null,
          subtotal: computed.subtotal,
          discount_total: computed.discount_total,
          tax_total: computed.tax_total,
          grand_total: computed.grand_total,
          terms: d.terms || null,
          notes: d.notes || null,
          createdBy: actor.id,
          updatedBy: actor.id,
          lines: {
            create: computed.lines.map((l) => ({
              productId: l.productId,
              sort_order: l.sort_order,
              description: l.description,
              quantity: l.quantity,
              unit: l.unit,
              unit_price: l.unit_price,
              discount_pct: l.discount_pct,
              tax_pct: l.tax_pct,
              line_subtotal: l.line_subtotal,
              line_tax: l.line_tax,
              line_total: l.line_total,
            })),
          },
          statusHistory: {
            create: {
              entity_type: "quotation",
              entity_id: "00000000-0000-0000-0000-000000000000", // replaced below
              from_stage: null,
              to_stage: "DRAFT",
              changed_by: actor.id,
            },
          },
        },
        include: { lines: { orderBy: { sort_order: "asc" } } },
      });

      await tx.crm_PipelineHistory.updateMany({
        where: { quotationId: q.id },
        data: { entity_id: q.id },
      });

      await tx.crm_QuotationRevisions.create({
        data: {
          quotationId: q.id,
          revision_number: 1,
          snapshot: serializeDecimals(q) as any,
          note: "Initial revision",
          createdBy: actor.id,
        },
      });

      return q;
    });

    await writeAuditLog({
      entityType: "quotation",
      entityId: created.id,
      action: "created",
      changes: [{ field: "quotation_number", old: null, new: created.quotation_number }],
      userId: actor.id,
    });

    revalidatePath("/[locale]/(routes)/crm/quotations", "page");
    return { ok: true as const, data: serializeDecimals(created) };
  } catch (err) {
    console.error("[CREATE_QUOTATION]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to create quotation") };
  }
}

export async function updateQuotation(raw: z.input<typeof updateQuotationSchema>) {
  let actor;
  try {
    actor = await requirePermission("quotations", "edit");
  } catch (e) {
    if (e instanceof AuthenticationError) return { ok: false as const, error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { ok: false as const, error: "Forbidden" };
    throw e;
  }

  const parsed = updateQuotationSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid quotation data" };
  }
  const d = parsed.data;
  const computed = computeQuotationTotals(d.lines);

  try {
    const updated = await prismadb.$transaction(async (tx) => {
      const existing = await tx.crm_Quotations.findUnique({
        where: { id: d.id },
        include: { lines: true },
      });
      if (!existing) throw new Error("NOT_FOUND");
      if (existing.status === "ACCEPTED") {
        throw new Error("LOCKED_ACCEPTED");
      }

      const nextRev = existing.revision_number + 1;
      await tx.crm_QuotationLines.deleteMany({ where: { quotationId: d.id } });
      const q = await tx.crm_Quotations.update({
        where: { id: d.id },
        data: {
          revision_number: nextRev,
          accountId: d.accountId || null,
          contactId: d.contactId || null,
          currency: d.currency.toUpperCase(),
          valid_until: d.valid_until ? new Date(d.valid_until) : null,
          follow_up_date: d.follow_up_date ? new Date(d.follow_up_date) : null,
          subtotal: computed.subtotal,
          discount_total: computed.discount_total,
          tax_total: computed.tax_total,
          grand_total: computed.grand_total,
          terms: d.terms || null,
          notes: d.notes || null,
          updatedBy: actor.id,
          lines: {
            create: computed.lines.map((l) => ({
              productId: l.productId,
              sort_order: l.sort_order,
              description: l.description,
              quantity: l.quantity,
              unit: l.unit,
              unit_price: l.unit_price,
              discount_pct: l.discount_pct,
              tax_pct: l.tax_pct,
              line_subtotal: l.line_subtotal,
              line_tax: l.line_tax,
              line_total: l.line_total,
            })),
          },
        },
        include: { lines: { orderBy: { sort_order: "asc" } } },
      });

      await tx.crm_QuotationRevisions.create({
        data: {
          quotationId: q.id,
          revision_number: nextRev,
          snapshot: serializeDecimals(q) as any,
          note: d.revision_note || `Revision ${nextRev}`,
          createdBy: actor.id,
        },
      });

      return q;
    });

    await writeAuditLog({
      entityType: "quotation",
      entityId: updated.id,
      action: "updated",
      changes: [{ field: "revision_number", old: updated.revision_number - 1, new: updated.revision_number }],
      userId: actor.id,
    });

    revalidatePath("/[locale]/(routes)/crm/quotations", "page");
    revalidatePath(`/[locale]/(routes)/crm/quotations/${updated.id}`, "page");
    return { ok: true as const, data: serializeDecimals(updated) };
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return { ok: false as const, error: "Quotation not found" };
    }
    if (err instanceof Error && err.message === "LOCKED_ACCEPTED") {
      return { ok: false as const, error: "Accepted quotations are locked and cannot be edited." };
    }
    console.error("[UPDATE_QUOTATION]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to update quotation") };
  }
}

export async function changeQuotationStatus(raw: z.input<typeof statusSchema>) {
  let actor;
  try {
    actor = await requirePermission("quotations", "edit");
  } catch (e) {
    if (e instanceof AuthenticationError) return { ok: false as const, error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { ok: false as const, error: "Forbidden" };
    throw e;
  }

  const parsed = statusSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid status" };
  }

  const d = parsed.data;
  if (d.status === "REJECTED" && !d.reason?.trim()) {
    return { ok: false as const, error: "A reason is required when marking a quotation Rejected." };
  }

  try {
    const updated = await prismadb.$transaction(async (tx) => {
      const existing = await tx.crm_Quotations.findUnique({ where: { id: d.id } });
      if (!existing) throw new Error("NOT_FOUND");
      const now = new Date();
      const q = await tx.crm_Quotations.update({
        where: { id: d.id },
        data: {
          status: d.status,
          status_reason: d.reason?.trim() || null,
          sent_at: d.status === "SENT" ? existing.sent_at ?? now : existing.sent_at,
          accepted_at: d.status === "ACCEPTED" ? existing.accepted_at ?? now : existing.accepted_at,
          rejected_at: d.status === "REJECTED" ? existing.rejected_at ?? now : existing.rejected_at,
          updatedBy: actor.id,
        },
      });
      await tx.crm_PipelineHistory.create({
        data: {
          entity_type: "quotation",
          entity_id: q.id,
          quotationId: q.id,
          from_stage: existing.status,
          to_stage: d.status,
          reason: d.reason?.trim() || null,
          changed_by: actor.id,
          changed_at: now,
        },
      });
      return { before: existing.status, after: q };
    });

    await writeAuditLog({
      entityType: "quotation",
      entityId: d.id,
      action: "updated",
      changes: [{ field: "status", old: updated.before, new: d.status }],
      userId: actor.id,
    });

    revalidatePath("/[locale]/(routes)/crm/quotations", "page");
    revalidatePath(`/[locale]/(routes)/crm/quotations/${d.id}`, "page");
    return { ok: true as const, data: serializeDecimals(updated.after) };
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return { ok: false as const, error: "Quotation not found" };
    }
    console.error("[CHANGE_QUOTATION_STATUS]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to update quotation status") };
  }
}
