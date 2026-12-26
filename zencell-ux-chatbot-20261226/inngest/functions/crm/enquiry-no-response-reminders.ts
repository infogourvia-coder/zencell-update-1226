import { inngest } from "@/inngest/client";
import { prismadb } from "@/lib/prisma";
import { createAutoTask } from "@/lib/crm/auto-task";

const THRESHOLDS = [
  { key: "24h", hours: 24, label: "24 hours" },
  { key: "3d", hours: 72, label: "3 days" },
  { key: "7d", hours: 168, label: "7 days" },
] as const;

function hoursAgo(now: Date, hours: number) {
  return new Date(now.getTime() - hours * 60 * 60 * 1000);
}

// Daily reminder for enquiries with no response/update after 24h/3d/7d.
// Idempotent via stable auto-task title (dedupAnyStatus) and "no note after creation" guard.
export const enquiryNoResponseReminders = inngest.createFunction(
  {
    id: "crm-enquiry-no-response-reminders",
    name: "CRM: Enquiry no-response reminders",
    triggers: [{ cron: "15 7 * * *" }],
  },
  async ({ step }) => {
    const now = new Date();
    let created = 0;

    for (const t of THRESHOLDS) {
      const cutoff = hoursAgo(now, t.hours);
      const candidates = await step.run(`find-${t.key}`, async () => {
        return prismadb.crm_Enquiries.findMany({
          where: {
            status: { in: ["NEW", "UNDER_REVIEW"] },
            assigned_to: { not: null },
            createdAt: { lte: cutoff },
          },
          select: {
            id: true,
            ref_id: true,
            name: true,
            type: true,
            assigned_to: true,
            createdAt: true,
          },
          take: 500,
        });
      });

      for (const e of candidates) {
        const result = await step.run(`remind-${t.key}-${e.id}`, async () => {
          // Skip if there is any note after creation (a response).
          const noteCount = await prismadb.crm_EnquiryNotes.count({
            where: { enquiry_id: e.id, createdAt: { gt: e.createdAt } },
          });
          if (noteCount > 0) return { skipped: true as const };

          const title = `Enquiry no-response ${t.key}: ${e.ref_id}`;
          const task = await createAutoTask({
            title,
            content: `Enquiry ${e.ref_id} (${e.type}, ${e.name}) has had no response for ${t.label}.\n${process.env.NEXT_PUBLIC_APP_URL || ""}/crm/enquiries?ref=${encodeURIComponent(e.ref_id)}`,
            accountId: null,
            assigneeId: e.assigned_to,
            dueDateAt: now,
            dedupAnyStatus: true,
          });
          return { skipped: false as const, taskCreated: !!task };
        });

        if (!result.skipped && result.taskCreated) created += 1;
      }
    }

    return { created };
  }
);
