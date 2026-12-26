import { inngest } from "@/inngest/client";
import { prismadb } from "@/lib/prisma";
import { addBusinessDays } from "@/lib/enquiries/server";

// Phase 3: when a public enquiry is created, ensure the first follow-up CRM
// task exists (1 business day). Idempotent by (title, assignee, active status).
export const enquiryFollowUp = inngest.createFunction(
  {
    id: "crm-enquiry-follow-up",
    name: "CRM: Enquiry follow-up task",
    triggers: [{ event: "crm/enquiry.created" }],
  },
  async ({ event, step }) => {
    const { enquiry_id, ref_id, type, name, assigned_to } = event.data as {
      enquiry_id: string;
      ref_id: string;
      type: string;
      name: string;
      assigned_to: string | null;
    };

    if (!assigned_to) return { skipped: true, reason: "no assignee" };

    const result = await step.run("ensure-follow-up-task", async () => {
      const title = `Follow up enquiry ${ref_id}`;
      const existing = await prismadb.crm_Accounts_Tasks.findFirst({
        where: {
          title,
          user: assigned_to,
          taskStatus: { in: ["ACTIVE", "PENDING"] },
        },
        select: { id: true },
      });
      if (existing) return { created: false, taskId: existing.id };

      const due = addBusinessDays(new Date(), 1);
      const task = await prismadb.crm_Accounts_Tasks.create({
        data: {
          v: 0,
          title,
          content: `New ${type} enquiry from ${name}. Ref: ${ref_id}`,
          priority: "high",
          taskStatus: "ACTIVE",
          user: assigned_to,
          createdBy: assigned_to,
          dueDateAt: due,
        },
      });
      return { created: true, taskId: task.id };
    });

    // Mark enquiry as having its follow-up ensured (best-effort audit trail).
    await step.run("touch-enquiry", async () => {
      await prismadb.crm_Enquiries.update({
        where: { id: enquiry_id },
        data: { updatedAt: new Date() },
      }).catch(() => null);
      return { ok: true };
    });

    return result;
  }
);
