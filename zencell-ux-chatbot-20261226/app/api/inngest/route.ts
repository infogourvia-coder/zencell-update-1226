import { serve } from "inngest/next";
import { inngest } from "@/inngest/client";
import { campaignScheduleSend } from "@/inngest/functions/campaigns/schedule-send";
import { campaignSendStep } from "@/inngest/functions/campaigns/send-step";
import { campaignProcessFollowUp } from "@/inngest/functions/campaigns/process-follow-up";
import { campaignSendNow } from "@/inngest/functions/campaigns/send-now";
import { reportSendScheduled } from "@/inngest/functions/reports/send-scheduled";
import { qualifiedCadence } from "@/inngest/functions/crm/qualified-cadence";
import { killRule } from "@/inngest/functions/crm/kill-rule";
import { careTasks } from "@/inngest/functions/crm/care-tasks";
import { recycleTargets } from "@/inngest/functions/crm/recycle-targets";
import { renewalReminders } from "@/inngest/functions/crm/renewal-reminders";
import { calendarProcessEvent } from "@/inngest/functions/calendar/process-event";
import { generateDocumentThumbnail } from "@/inngest/functions/documents/generate-thumbnail";
import { syncExchangeRates } from "@/inngest/functions/ecb/sync-exchange-rates";
import { enquiryFollowUp } from "@/inngest/functions/crm/enquiry-follow-up";
import { enquiryNoResponseReminders } from "@/inngest/functions/crm/enquiry-no-response-reminders";
import { retryFailedWhatsAppMessages } from "@/inngest/functions/manufacturing/workflow-events";

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [
    campaignScheduleSend,
    campaignSendStep,
    campaignProcessFollowUp,
    campaignSendNow,
    reportSendScheduled,
    qualifiedCadence,
    killRule,
    careTasks,
    recycleTargets,
    renewalReminders,
    calendarProcessEvent,
    generateDocumentThumbnail,
    syncExchangeRates,
    enquiryFollowUp,
    enquiryNoResponseReminders,
    retryFailedWhatsAppMessages,
  ],
});
