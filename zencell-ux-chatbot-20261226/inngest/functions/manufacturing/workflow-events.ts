import { inngest } from "@/inngest/client";
import { prismadb } from "@/lib/prisma";
import { isWhatsAppCloudApiConfigured, sendWhatsAppCloudApiMessage } from "@/lib/whatsapp";

/**
 * Retries failed WhatsApp Cloud API messages safely with idempotency.
 * Click-to-send (wa.me) items are intentionally left in the user's manual queue
 * and are NEVER falsely marked SENT.
 */
export const retryFailedWhatsAppMessages = inngest.createFunction(
  {
    id: "manufacturing-retry-failed-whatsapp",
    retries: 2,
    triggers: [{ cron: "*/15 * * * *" }],
  },
  async ({ step }) => {
    if (!isWhatsAppCloudApiConfigured()) {
      return { skipped: true, reason: "Cloud API not configured (click-to-send active)." };
    }

    const failed = await step.run("load-failed-wa-items", async () => {
      const db = prismadb as any;
      if (!db.crm_WhatsAppQueue?.findMany) return [];
      return db.crm_WhatsAppQueue.findMany({
        where: {
          status: "FAILED",
          delivery_mode: "CLOUD_API",
          attempts: { lt: 3 },
        },
        orderBy: { failed_at: "asc" },
        take: 25,
        select: { id: true, recipient_phone: true, message_text: true, attempts: true },
      });
    });

    let sent = 0;
    let stillFailed = 0;

    for (const item of failed) {
      const result = await step.run(`retry-wa-${item.id}`, async () => {
        const db = prismadb as any;
        const res = await sendWhatsAppCloudApiMessage({
          toPhone: item.recipient_phone,
          body: item.message_text,
        });
        const nextAttempts = (item.attempts ?? 0) + 1;
        if (res.sent) {
          await db.crm_WhatsAppQueue.update({
            where: { id: item.id },
            data: {
              status: "SENT",
              provider_message_id: res.providerMessageId,
              provider_status: res.status,
              attempts: nextAttempts,
              last_error: null,
              failed_at: null,
            },
          });
          return "sent";
        }
        await db.crm_WhatsAppQueue.update({
          where: { id: item.id },
          data: {
            status: "FAILED",
            attempts: nextAttempts,
            last_error: res.error,
            failed_at: new Date(),
          },
        });
        return "failed";
      });

      if (result === "sent") sent++;
      else stillFailed++;
    }

    return { processed: failed.length, sent, stillFailed };
  }
);
