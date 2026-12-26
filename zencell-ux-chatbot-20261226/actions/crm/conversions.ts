"use server";

import { revalidatePath } from "next/cache";
import { prismadb } from "@/lib/prisma";
import { requirePermission, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { writeAuditLog } from "@/lib/audit-log";
import { nextSeriesNumber } from "@/lib/number-series";
import { computeQuotationTotals } from "@/lib/crm/pipeline";
import { describeDatabaseError, getErrorCode } from "@/lib/prisma-errors";
import { serializeDecimals } from "@/lib/serialize-decimals";

/**
 * One-time, concurrency-safe conversions backed by DB @unique source links:
 *   Inquiry -> Lead -> Opportunity -> Quotation -> Sales Order (crm_Orders)
 *
 * Calling any conversion twice (double-click or two concurrent users) returns
 * the single existing target record with `alreadyConverted: true`.
 */

export async function convertEnquiryToLead(enquiryId: string) {
  let actor;
  try {
    actor = await requirePermission("crm", "create");
  } catch (e) {
    if (e instanceof AuthenticationError) return { ok: false as const, error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { ok: false as const, error: "Forbidden" };
    throw e;
  }

  try {
    const existing = await prismadb.crm_Leads.findUnique({
      where: { source_enquiry_id: enquiryId },
      select: { id: true },
    });
    if (existing) {
      return { ok: true as const, id: existing.id, alreadyConverted: true as const };
    }

    const result = await prismadb.$transaction(async (tx) => {
      const enquiry = await tx.crm_Enquiries.findUnique({ where: { id: enquiryId } });
      if (!enquiry) throw new Error("NOT_FOUND");

      const nameParts = enquiry.name.trim().split(/\s+/);
      const firstName = nameParts.length > 1 ? nameParts.slice(0, -1).join(" ") : null;
      const lastName = nameParts[nameParts.length - 1] || enquiry.name;

      const lead = await tx.crm_Leads.create({
        data: {
          v: 0,
          source_enquiry_id: enquiry.id,
          firstName,
          lastName,
          company: enquiry.company || enquiry.firm_name || null,
          email: enquiry.email,
          phone: enquiry.mobile,
          description: enquiry.message || enquiry.products_interest || null,
          assigned_to: enquiry.assigned_to ?? actor.id,
          accountsIDs: enquiry.account_id,
          follow_up_date: enquiry.follow_up_date,
          createdBy: actor.id,
          updatedBy: actor.id,
        },
        select: { id: true },
      });

      await tx.crm_Enquiries.update({
        where: { id: enquiry.id },
        data: { lead_id: lead.id },
      });

      await tx.crm_PipelineHistory.create({
        data: {
          entity_type: "enquiry",
          entity_id: enquiry.id,
          from_stage: "NEW_INQUIRY",
          to_stage: "QUALIFIED_LEAD",
          reason: "Converted to Lead",
          changed_by: actor.id,
        },
      });

      return lead;
    });

    await writeAuditLog({
      entityType: "lead",
      entityId: result.id,
      action: "created",
      changes: [{ field: "source_enquiry_id", old: null, new: enquiryId }],
      userId: actor.id,
    });

    revalidatePath("/[locale]/(routes)/crm/enquiries", "page");
    revalidatePath(`/[locale]/(routes)/crm/enquiries/${enquiryId}`, "page");
    revalidatePath("/[locale]/(routes)/crm/leads", "page");
    return { ok: true as const, id: result.id, alreadyConverted: false as const };
  } catch (err) {
    if (getErrorCode(err) === "P2002") {
      const winner = await prismadb.crm_Leads.findUnique({
        where: { source_enquiry_id: enquiryId },
        select: { id: true },
      });
      if (winner) return { ok: true as const, id: winner.id, alreadyConverted: true as const };
    }
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return { ok: false as const, error: "Enquiry not found" };
    }
    console.error("[CONVERT_ENQUIRY_TO_LEAD]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to convert enquiry to lead") };
  }
}

export async function convertLeadToOpportunity(leadId: string) {
  let actor;
  try {
    actor = await requirePermission("crm", "create");
  } catch (e) {
    if (e instanceof AuthenticationError) return { ok: false as const, error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { ok: false as const, error: "Forbidden" };
    throw e;
  }

  try {
    const existing = await prismadb.crm_Opportunities.findUnique({
      where: { source_lead_id: leadId },
      select: { id: true },
    });
    if (existing) {
      return { ok: true as const, id: existing.id, alreadyConverted: true as const };
    }

    const result = await prismadb.$transaction(async (tx) => {
      const lead = await tx.crm_Leads.findUnique({ where: { id: leadId } });
      if (!lead) throw new Error("NOT_FOUND");

      const oppName = [lead.company, [lead.firstName, lead.lastName].filter(Boolean).join(" ")]
        .filter(Boolean)
        .join(" — ");

      const opp = await tx.crm_Opportunities.create({
        data: {
          v: 0,
          source_lead_id: lead.id,
          name: oppName || `Opportunity from ${lead.lastName}`,
          account: lead.accountsIDs,
          assigned_to: lead.assigned_to ?? actor.id,
          description: lead.description,
          pipeline_stage: "FOLLOW_UP",
          follow_up_date: lead.follow_up_date,
          status: "ACTIVE",
          createdBy: actor.id,
          updatedBy: actor.id,
        },
        select: { id: true },
      });

      await tx.crm_PipelineHistory.create({
        data: {
          entity_type: "opportunity",
          entity_id: opp.id,
          from_stage: "QUALIFIED_LEAD",
          to_stage: "FOLLOW_UP",
          reason: "Converted from Lead",
          changed_by: actor.id,
        },
      });

      return opp;
    });

    await writeAuditLog({
      entityType: "opportunity",
      entityId: result.id,
      action: "created",
      changes: [{ field: "source_lead_id", old: null, new: leadId }],
      userId: actor.id,
    });

    revalidatePath("/[locale]/(routes)/crm/leads", "page");
    revalidatePath("/[locale]/(routes)/crm/opportunities", "page");
    revalidatePath("/[locale]/(routes)/crm/pipeline", "page");
    return { ok: true as const, id: result.id, alreadyConverted: false as const };
  } catch (err) {
    if (getErrorCode(err) === "P2002") {
      const winner = await prismadb.crm_Opportunities.findUnique({
        where: { source_lead_id: leadId },
        select: { id: true },
      });
      if (winner) return { ok: true as const, id: winner.id, alreadyConverted: true as const };
    }
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return { ok: false as const, error: "Lead not found" };
    }
    console.error("[CONVERT_LEAD_TO_OPPORTUNITY]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to convert lead to opportunity") };
  }
}

export async function convertOpportunityToQuotation(opportunityId: string) {
  let actor;
  try {
    actor = await requirePermission("quotations", "create");
  } catch (e) {
    if (e instanceof AuthenticationError) return { ok: false as const, error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { ok: false as const, error: "Forbidden" };
    throw e;
  }

  try {
    const existing = await prismadb.crm_Quotations.findUnique({
      where: { source_opportunity_id: opportunityId },
      select: { id: true, quotation_number: true },
    });
    if (existing) {
      return {
        ok: true as const,
        id: existing.id,
        quotationNumber: existing.quotation_number,
        alreadyConverted: true as const,
      };
    }

    const result = await prismadb.$transaction(async (tx) => {
      const opp = await tx.crm_Opportunities.findUnique({
        where: { id: opportunityId },
        include: { lineItems: { orderBy: { sort_order: "asc" } } },
      });
      if (!opp) throw new Error("NOT_FOUND");

      const quotationNumber = await nextSeriesNumber("QUOTATION", { tx: tx as any });
      const rawLines =
        opp.lineItems.length > 0
          ? opp.lineItems.map((li) => ({
              productId: li.productId,
              description: li.name,
              quantity: li.quantity,
              unit_price: li.unit_price.toString(),
              discount_pct: li.discount_type === "PERCENTAGE" ? li.discount_value.toString() : "0",
              tax_pct: "0",
            }))
          : [
              {
                description: opp.name || "Proposed supply",
                quantity: 1,
                unit_price: opp.expected_revenue.toString(),
                discount_pct: "0",
                tax_pct: "0",
              },
            ];

      const computed = computeQuotationTotals(rawLines);
      const q = await tx.crm_Quotations.create({
        data: {
          quotation_number: quotationNumber,
          revision_number: 1,
          status: "DRAFT",
          source_opportunity_id: opp.id,
          accountId: opp.account,
          contactId: opp.contact,
          assigned_to: opp.assigned_to ?? actor.id,
          currency: opp.currency || "INR",
          follow_up_date: opp.follow_up_date,
          subtotal: computed.subtotal,
          discount_total: computed.discount_total,
          tax_total: computed.tax_total,
          grand_total: computed.grand_total,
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
        },
        include: { lines: true },
      });

      await tx.crm_QuotationRevisions.create({
        data: {
          quotationId: q.id,
          revision_number: 1,
          snapshot: serializeDecimals(q) as any,
          note: "Converted from opportunity",
          createdBy: actor.id,
        },
      });

      await tx.crm_Opportunities.update({
        where: { id: opp.id },
        data: { pipeline_stage: "QUOTATION", updatedBy: actor.id },
      });

      await tx.crm_PipelineHistory.create({
        data: {
          entity_type: "opportunity",
          entity_id: opp.id,
          quotationId: q.id,
          from_stage: opp.pipeline_stage ?? "FOLLOW_UP",
          to_stage: "QUOTATION",
          reason: `Converted to Quotation ${q.quotation_number}`,
          changed_by: actor.id,
        },
      });

      return q;
    });

    await writeAuditLog({
      entityType: "quotation",
      entityId: result.id,
      action: "created",
      changes: [{ field: "source_opportunity_id", old: null, new: opportunityId }],
      userId: actor.id,
    });

    revalidatePath("/[locale]/(routes)/crm/quotations", "page");
    revalidatePath("/[locale]/(routes)/crm/pipeline", "page");
    return {
      ok: true as const,
      id: result.id,
      quotationNumber: result.quotation_number,
      alreadyConverted: false as const,
    };
  } catch (err) {
    if (getErrorCode(err) === "P2002") {
      const winner = await prismadb.crm_Quotations.findUnique({
        where: { source_opportunity_id: opportunityId },
        select: { id: true, quotation_number: true },
      });
      if (winner) {
        return {
          ok: true as const,
          id: winner.id,
          quotationNumber: winner.quotation_number,
          alreadyConverted: true as const,
        };
      }
    }
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return { ok: false as const, error: "Opportunity not found" };
    }
    console.error("[CONVERT_OPPORTUNITY_TO_QUOTATION]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to convert opportunity to quotation") };
  }
}

export async function convertQuotationToOrder(quotationId: string) {
  let actor;
  try {
    actor = await requirePermission("orders", "create");
  } catch (e) {
    if (e instanceof AuthenticationError) return { ok: false as const, error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { ok: false as const, error: "Forbidden" };
    throw e;
  }

  try {
    const existing = await prismadb.crm_Orders.findUnique({
      where: { source_quotation_id: quotationId },
      select: { id: true, order_number: true },
    });
    if (existing) {
      return {
        ok: true as const,
        id: existing.id,
        orderNumber: existing.order_number,
        alreadyConverted: true as const,
      };
    }

    const result = await prismadb.$transaction(async (tx) => {
      const quotation = await tx.crm_Quotations.findUnique({
        where: { id: quotationId },
        include: { lines: { orderBy: { sort_order: "asc" } } },
      });
      if (!quotation) throw new Error("NOT_FOUND");
      if (quotation.status === "REJECTED" || quotation.status === "EXPIRED") {
        throw new Error("INVALID_STATUS");
      }

      const orderNumber = await nextSeriesNumber("SALES_ORDER", { tx: tx as any });
      const now = new Date();
      const order = await tx.crm_Orders.create({
        data: {
          order_number: orderNumber,
          status: "CONFIRMED",
          source_quotation_id: quotation.id,
          accountId: quotation.accountId,
          assigned_to: quotation.assigned_to ?? actor.id,
          order_date: now,
          order_value: quotation.grand_total,
          remarks: `Converted from quotation ${quotation.quotation_number} (Rev ${quotation.revision_number})`,
          createdBy: actor.id,
          updatedBy: actor.id,
          items: {
            create: quotation.lines.map((l) => ({
              productId: l.productId,
              product_name: l.description,
              quantity: l.quantity,
              unit: l.unit,
            })),
          },
          stage_history: {
            create: {
              stage: "ORDER_CONFIRMED",
              status: "COMPLETED",
              notes: `Created from quotation ${quotation.quotation_number}`,
              changed_by: actor.id,
              changed_at: now,
            },
          },
        },
        select: { id: true, order_number: true },
      });

      await tx.crm_Quotations.update({
        where: { id: quotation.id },
        data: {
          status: "ACCEPTED",
          accepted_at: quotation.accepted_at ?? now,
          updatedBy: actor.id,
        },
      });

      if (quotation.source_opportunity_id) {
        await tx.crm_Opportunities.update({
          where: { id: quotation.source_opportunity_id },
          data: { pipeline_stage: "CONFIRMED_ORDER", updatedBy: actor.id },
        });
      }

      await tx.crm_PipelineHistory.create({
        data: {
          entity_type: "quotation",
          entity_id: quotation.id,
          quotationId: quotation.id,
          from_stage: quotation.status,
          to_stage: "CONFIRMED_ORDER",
          reason: `Converted to Sales Order ${order.order_number}`,
          changed_by: actor.id,
          changed_at: now,
        },
      });

      return order;
    });

    await writeAuditLog({
      entityType: "order",
      entityId: result.id,
      action: "created",
      changes: [{ field: "source_quotation_id", old: null, new: quotationId }],
      userId: actor.id,
    });

    revalidatePath("/[locale]/(routes)/crm/quotations", "page");
    revalidatePath(`/[locale]/(routes)/crm/quotations/${quotationId}`, "page");
    revalidatePath("/[locale]/(routes)/crm/orders", "page");
    revalidatePath("/[locale]/(routes)/crm/pipeline", "page");
    return {
      ok: true as const,
      id: result.id,
      orderNumber: result.order_number,
      alreadyConverted: false as const,
    };
  } catch (err) {
    if (getErrorCode(err) === "P2002") {
      const winner = await prismadb.crm_Orders.findUnique({
        where: { source_quotation_id: quotationId },
        select: { id: true, order_number: true },
      });
      if (winner) {
        return {
          ok: true as const,
          id: winner.id,
          orderNumber: winner.order_number,
          alreadyConverted: true as const,
        };
      }
    }
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return { ok: false as const, error: "Quotation not found" };
    }
    if (err instanceof Error && err.message === "INVALID_STATUS") {
      return { ok: false as const, error: "Rejected or expired quotations cannot be converted to an order." };
    }
    console.error("[CONVERT_QUOTATION_TO_ORDER]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to convert quotation to sales order") };
  }
}
