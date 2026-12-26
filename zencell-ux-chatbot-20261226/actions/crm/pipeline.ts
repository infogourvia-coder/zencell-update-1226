"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prismadb } from "@/lib/prisma";
import { requirePermission, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { writeAuditLog } from "@/lib/audit-log";
import {
  DEFAULT_PIPELINE_STAGES,
  isReasonRequiredForStage,
  type PipelineStageDef,
} from "@/lib/crm/pipeline";
import { describeDatabaseError, isMissingSchemaError } from "@/lib/prisma-errors";
import { serializeDecimalsList } from "@/lib/serialize-decimals";

export async function getConfiguredPipelineStages(): Promise<PipelineStageDef[]> {
  try {
    const rows = await prismadb.crm_ConfigOptions.findMany({
      where: { category: "pipeline_stage", isActive: true },
      orderBy: [{ sortOrder: "asc" }, { label: "asc" }],
    });
    if (rows.length === 0) return DEFAULT_PIPELINE_STAGES;
    return rows.map((r) => ({
      code: r.code.toUpperCase(),
      label: r.label,
      sortOrder: r.sortOrder,
      requiresReason: isReasonRequiredForStage(r.code),
      isTerminal: ["COMPLETED", "LOST", "CANCELLED"].includes(r.code.toUpperCase()),
    }));
  } catch (err) {
    if (isMissingSchemaError(err)) return DEFAULT_PIPELINE_STAGES;
    console.error("[GET_CONFIGURED_PIPELINE_STAGES]", err);
    return DEFAULT_PIPELINE_STAGES;
  }
}

export async function getPipelineBoard() {
  try {
    await requirePermission("crm", "view");
  } catch (e) {
    if (e instanceof AuthenticationError) return { state: "error" as const, stages: [], items: [], error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { state: "error" as const, stages: [], items: [], error: "Forbidden" };
    throw e;
  }

  try {
    const [stages, opps] = await Promise.all([
      getConfiguredPipelineStages(),
      prismadb.crm_Opportunities.findMany({
        where: { deletedAt: null },
        orderBy: [{ updatedAt: "desc" }],
        include: {
          assigned_account: { select: { id: true, name: true } },
          assigned_to_user: { select: { id: true, name: true, email: true } },
          quotation: { select: { id: true, quotation_number: true, status: true } },
        },
        take: 250,
      }),
    ]);

    const items = serializeDecimalsList(opps).map((o) => ({
      id: o.id,
      name: o.name || "Untitled Deal",
      stage: o.pipeline_stage || "FOLLOW_UP",
      expected_revenue: Number(o.expected_revenue ?? 0),
      currency: o.currency || "INR",
      loss_reason: o.loss_reason ?? null,
      follow_up_date: o.follow_up_date ? new Date(o.follow_up_date).toISOString() : null,
      accountName: o.assigned_account?.name ?? null,
      ownerName: o.assigned_to_user?.name || o.assigned_to_user?.email || "Unassigned",
      quotationNumber: o.quotation?.quotation_number ?? null,
      quotationId: o.quotation?.id ?? null,
    }));

    return { state: "ok" as const, stages, items };
  } catch (err) {
    if (isMissingSchemaError(err)) {
      return { state: "migrationRequired" as const, stages: DEFAULT_PIPELINE_STAGES, items: [] };
    }
    console.error("[GET_PIPELINE_BOARD]", err);
    return {
      state: "error" as const,
      stages: DEFAULT_PIPELINE_STAGES,
      items: [],
      error: describeDatabaseError(err, "Unable to load sales pipeline"),
    };
  }
}

const moveSchema = z.object({
  opportunityId: z.string().uuid(),
  toStage: z.string().trim().min(1).max(60),
  reason: z.string().trim().max(1000).optional().nullable(),
});

export async function movePipelineStage(raw: z.input<typeof moveSchema>) {
  let actor;
  try {
    actor = await requirePermission("crm", "edit");
  } catch (e) {
    if (e instanceof AuthenticationError) return { ok: false as const, error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { ok: false as const, error: "Forbidden" };
    throw e;
  }

  const parsed = moveSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message || "Invalid stage move" };
  }

  const d = parsed.data;
  const normalizedStage = d.toStage.toUpperCase();
  const reason = d.reason?.trim() || null;

  if (isReasonRequiredForStage(normalizedStage) && !reason) {
    return {
      ok: false as const,
      error: `A reason is required when moving a deal to ${normalizedStage}.`,
    };
  }

  try {
    const moved = await prismadb.$transaction(async (tx) => {
      const existing = await tx.crm_Opportunities.findUnique({
        where: { id: d.opportunityId },
        select: { id: true, pipeline_stage: true },
      });
      if (!existing) throw new Error("NOT_FOUND");

      const nextStatus =
        normalizedStage === "LOST" || normalizedStage === "CANCELLED" || normalizedStage === "COMPLETED"
          ? "CLOSED"
          : "ACTIVE";

      await tx.crm_Opportunities.update({
        where: { id: d.opportunityId },
        data: {
          pipeline_stage: normalizedStage,
          loss_reason: isReasonRequiredForStage(normalizedStage) ? reason : null,
          status: nextStatus,
          stage_entered_at: new Date(),
          updatedBy: actor.id,
        },
      });

      await tx.crm_PipelineHistory.create({
        data: {
          entity_type: "opportunity",
          entity_id: d.opportunityId,
          from_stage: existing.pipeline_stage ?? "FOLLOW_UP",
          to_stage: normalizedStage,
          reason,
          changed_by: actor.id,
        },
      });

      return { from: existing.pipeline_stage ?? "FOLLOW_UP", to: normalizedStage };
    });

    await writeAuditLog({
      entityType: "opportunity",
      entityId: d.opportunityId,
      action: "updated",
      changes: [
        { field: "pipeline_stage", old: moved.from, new: moved.to },
        ...(reason ? [{ field: "loss_reason", old: null, new: reason }] : []),
      ],
      userId: actor.id,
    });

    revalidatePath("/[locale]/(routes)/crm/pipeline", "page");
    revalidatePath("/[locale]/(routes)/crm/opportunities", "page");
    return { ok: true as const };
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return { ok: false as const, error: "Opportunity not found" };
    }
    console.error("[MOVE_PIPELINE_STAGE]", err);
    return { ok: false as const, error: describeDatabaseError(err, "Failed to move pipeline stage") };
  }
}
