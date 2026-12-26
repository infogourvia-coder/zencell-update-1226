"use server";

import { z } from "zod";
import { prismadb } from "@/lib/prisma";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";
import {
  DEFAULT_WORKFLOW_RULES,
  FULL_17_STAGE_WORKFLOW_RULES,
  ORDER_WORKFLOW_STAGES,
} from "@/lib/orders/workflow";
import { STAFF_DEPARTMENTS } from "@/lib/staff";
import { revalidatePath } from "next/cache";

export async function getWorkflowRulesWithFallback() {
  try {
    const db = prismadb as any;
    if (!db.crm_OrderWorkflowRules?.findMany) {
      return DEFAULT_WORKFLOW_RULES.map((r) => ({
        ...r,
        id: `default-${r.stage}`,
        default_assignee_id: null,
        backup_assignee_id: null,
        is_active: true,
      }));
    }
    const rows = await db.crm_OrderWorkflowRules.findMany({
      orderBy: [{ sort_order: "asc" }, { stage: "asc" }],
      include: {
        default_assignee: { select: { id: true, name: true, email: true, department: true } },
        backup_assignee: { select: { id: true, name: true, email: true, department: true } },
      },
    });
    if (rows.length === 0) {
      return DEFAULT_WORKFLOW_RULES.map((r) => ({
        ...r,
        id: `default-${r.stage}`,
        default_assignee_id: null,
        backup_assignee_id: null,
        is_active: true,
        default_assignee: null,
        backup_assignee: null,
      }));
    }
    return rows;
  } catch (err) {
    console.warn("[GET_WORKFLOW_RULES_FALLBACK]", err);
    return DEFAULT_WORKFLOW_RULES.map((r) => ({
      ...r,
      id: `default-${r.stage}`,
      default_assignee_id: null,
      backup_assignee_id: null,
      is_active: true,
      default_assignee: null,
      backup_assignee: null,
    }));
  }
}

export async function getFull17StageWorkflowRules() {
  try {
    const db = prismadb as any;
    if (!db.crm_OrderWorkflowRules?.findMany) {
      return FULL_17_STAGE_WORKFLOW_RULES.map((r) => ({
        ...r,
        id: `default-${r.stage}`,
        default_assignee_id: null,
        backup_assignee_id: null,
        is_active: true,
        default_assignee: null,
        backup_assignee: null,
      }));
    }
    const rows = await db.crm_OrderWorkflowRules.findMany({
      orderBy: [{ sort_order: "asc" }, { stage: "asc" }],
      include: {
        default_assignee: { select: { id: true, name: true, email: true, department: true } },
        backup_assignee: { select: { id: true, name: true, email: true, department: true } },
      },
    });
    if (rows.length < FULL_17_STAGE_WORKFLOW_RULES.length) {
      // Merge existing custom assignments into the full 17-stage rule set
      const byStage = new Map<string, any>(rows.map((r: any) => [r.stage, r]));
      return FULL_17_STAGE_WORKFLOW_RULES.map((r) => {
        const existing = byStage.get(r.stage);
        if (existing) return existing;
        return {
          ...r,
          id: `default-${r.stage}`,
          default_assignee_id: null,
          backup_assignee_id: null,
          is_active: true,
          default_assignee: null,
          backup_assignee: null,
        };
      });
    }
    return rows;
  } catch {
    return FULL_17_STAGE_WORKFLOW_RULES.map((r) => ({
      ...r,
      id: `default-${r.stage}`,
      default_assignee_id: null,
      backup_assignee_id: null,
      is_active: true,
      default_assignee: null,
      backup_assignee: null,
    }));
  }
}

const upsertRuleSchema = z.object({
  stage: z.enum(ORDER_WORKFLOW_STAGES),
  department: z.enum(STAFF_DEPARTMENTS),
  default_assignee_id: z.string().uuid().optional().nullable().or(z.literal("")),
  backup_assignee_id: z.string().uuid().optional().nullable().or(z.literal("")),
  due_hours: z.coerce.number().int().min(1).max(720),
  parallel_group: z.string().trim().max(40).optional().nullable().or(z.literal("")),
  sort_order: z.coerce.number().int().min(0).max(1000),
  is_active: z.boolean().default(true),
});

export async function upsertWorkflowRule(raw: z.input<typeof upsertRuleSchema>) {
  try {
    await requireRole(["admin"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { error: "Forbidden" };
    throw e;
  }

  const parsed = upsertRuleSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid workflow rule" };
  }

  const d = parsed.data;
  try {
    const db = prismadb as any;
    const rule = await db.crm_OrderWorkflowRules.upsert({
      where: { stage: d.stage },
      create: {
        stage: d.stage,
        department: d.department,
        default_assignee_id: d.default_assignee_id || null,
        backup_assignee_id: d.backup_assignee_id || null,
        due_hours: d.due_hours,
        parallel_group: d.parallel_group || null,
        sort_order: d.sort_order,
        is_active: d.is_active,
      },
      update: {
        department: d.department,
        default_assignee_id: d.default_assignee_id || null,
        backup_assignee_id: d.backup_assignee_id || null,
        due_hours: d.due_hours,
        parallel_group: d.parallel_group || null,
        sort_order: d.sort_order,
        is_active: d.is_active,
      },
    });
    revalidatePath("/[locale]/(routes)/admin/workflow-settings", "page");
    revalidatePath("/en/admin/workflow-settings", "page");
    return { ok: true, data: rule };
  } catch (err) {
    console.error("[UPSERT_WORKFLOW_RULE]", err);
    return { error: "Failed to save workflow rule (ensure migrations are applied)." };
  }
}

export async function seedDefaultWorkflowRules(mode: "full17" | "compact" = "full17") {
  try {
    await requireRole(["admin"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { error: "Forbidden" };
    throw e;
  }

  const rules = mode === "compact" ? DEFAULT_WORKFLOW_RULES : FULL_17_STAGE_WORKFLOW_RULES;

  try {
    const db = prismadb as any;
    for (const r of rules) {
      await db.crm_OrderWorkflowRules.upsert({
        where: { stage: r.stage },
        create: {
          stage: r.stage,
          department: r.department,
          due_hours: r.due_hours,
          parallel_group: r.parallel_group,
          sort_order: r.sort_order,
          is_active: true,
        },
        update: {
          sort_order: r.sort_order,
          parallel_group: r.parallel_group,
        },
      });
    }
    revalidatePath("/[locale]/(routes)/admin/workflow-settings", "page");
    revalidatePath("/en/admin/workflow-settings", "page");
    return { ok: true, count: rules.length };
  } catch (err) {
    console.error("[SEED_WORKFLOW_RULES]", err);
    return { error: "Failed to seed workflow rules." };
  }
}
