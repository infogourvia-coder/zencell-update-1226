"use server";

import { prismadb } from "@/lib/prisma";
import { requirePermission, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { describeDatabaseError, isMissingSchemaError } from "@/lib/prisma-errors";

export type FollowUpItem = {
  id: string;
  kind: "ENQUIRY" | "LEAD" | "OPPORTUNITY" | "QUOTATION" | "TASK";
  title: string;
  dueDate: string;
  status: string;
  ownerName: string;
  href: string;
};

export async function listUpcomingFollowUps() {
  try {
    await requirePermission("crm", "view");
  } catch (e) {
    if (e instanceof AuthenticationError) return { state: "error" as const, data: [] as FollowUpItem[], error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { state: "error" as const, data: [] as FollowUpItem[], error: "Forbidden" };
    throw e;
  }

  try {
    const [enquiries, leads, opportunities, quotations, tasks] = await Promise.all([
      prismadb.crm_Enquiries.findMany({
        where: { follow_up_date: { not: null }, status: { notIn: ["WON", "LOST", "CLOSED"] } },
        select: {
          id: true,
          ref_id: true,
          name: true,
          status: true,
          follow_up_date: true,
          assigned_to_user: { select: { name: true, email: true } },
        },
        take: 100,
      }),
      prismadb.crm_Leads.findMany({
        where: { deletedAt: null, follow_up_date: { not: null } },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          follow_up_date: true,
          assigned_to_user: { select: { name: true, email: true } },
        },
        take: 100,
      }),
      prismadb.crm_Opportunities.findMany({
        where: { deletedAt: null, follow_up_date: { not: null }, status: "ACTIVE" },
        select: {
          id: true,
          name: true,
          pipeline_stage: true,
          follow_up_date: true,
          assigned_to_user: { select: { name: true, email: true } },
        },
        take: 100,
      }),
      prismadb.crm_Quotations.findMany({
        where: { follow_up_date: { not: null }, status: { in: ["DRAFT", "SENT"] } },
        select: {
          id: true,
          quotation_number: true,
          status: true,
          follow_up_date: true,
          assignee: { select: { name: true, email: true } },
        },
        take: 100,
      }),
      prismadb.crm_Accounts_Tasks.findMany({
        where: { taskStatus: { not: "COMPLETE" }, dueDateAt: { not: null } },
        select: {
          id: true,
          title: true,
          taskStatus: true,
          dueDateAt: true,
          assigned_user: { select: { name: true, email: true } },
        },
        take: 100,
      }),
    ]);

    const items: FollowUpItem[] = [
      ...enquiries.map((e) => ({
        id: `enq-${e.id}`,
        kind: "ENQUIRY" as const,
        title: `${e.ref_id} — ${e.name}`,
        dueDate: e.follow_up_date!.toISOString(),
        status: e.status,
        ownerName: e.assigned_to_user?.name || e.assigned_to_user?.email || "Unassigned",
        href: `/crm/enquiries/${e.id}`,
      })),
      ...leads.map((l) => ({
        id: `lead-${l.id}`,
        kind: "LEAD" as const,
        title: [l.firstName, l.lastName].filter(Boolean).join(" "),
        dueDate: l.follow_up_date!.toISOString(),
        status: "FOLLOW_UP",
        ownerName: l.assigned_to_user?.name || l.assigned_to_user?.email || "Unassigned",
        href: `/crm/leads/${l.id}`,
      })),
      ...opportunities.map((o) => ({
        id: `opp-${o.id}`,
        kind: "OPPORTUNITY" as const,
        title: o.name || "Untitled Deal",
        dueDate: o.follow_up_date!.toISOString(),
        status: o.pipeline_stage || "FOLLOW_UP",
        ownerName: o.assigned_to_user?.name || o.assigned_to_user?.email || "Unassigned",
        href: `/crm/opportunities/${o.id}`,
      })),
      ...quotations.map((q) => ({
        id: `qt-${q.id}`,
        kind: "QUOTATION" as const,
        title: q.quotation_number,
        dueDate: q.follow_up_date!.toISOString(),
        status: q.status,
        ownerName: q.assignee?.name || q.assignee?.email || "Unassigned",
        href: `/crm/quotations/${q.id}`,
      })),
      ...tasks.map((t) => ({
        id: `task-${t.id}`,
        kind: "TASK" as const,
        title: t.title,
        dueDate: t.dueDateAt!.toISOString(),
        status: t.taskStatus || "ACTIVE",
        ownerName: t.assigned_user?.name || t.assigned_user?.email || "Unassigned",
        href: `/crm/tasks/viewtask/${t.id}`,
      })),
    ].sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());

    return { state: "ok" as const, data: items };
  } catch (err) {
    if (isMissingSchemaError(err)) return { state: "migrationRequired" as const, data: [] as FollowUpItem[] };
    console.error("[LIST_UPCOMING_FOLLOW_UPS]", err);
    return {
      state: "error" as const,
      data: [] as FollowUpItem[],
      error: describeDatabaseError(err, "Unable to load follow-ups"),
    };
  }
}
