import "server-only";

import { render } from "@react-email/render";
import sendEmail from "@/lib/sendmail";
import { prismadb } from "@/lib/prisma";
import EnquiryConfirmationEmail from "@/emails/EnquiryConfirmation";
import EnquiryStaffAlertEmail from "@/emails/EnquiryStaffAlert";
import type { EnquiryType } from "@/lib/enquiries";

type EnquiryEmailPayload = {
  refId: string;
  type: EnquiryType;
  name: string;
  email: string | null;
  mobile: string | null;
  state: string | null;
  message: string | null;
  locale: "en" | "hi";
  trackingUrl: string;
};

function appUrl() {
  return (process.env.NEXT_PUBLIC_APP_URL || "https://www.zencellhealthcare.com").replace(/\/$/, "");
}

function crmEnquiryUrl(refId: string) {
  return `${appUrl()}/crm/enquiries?ref=${encodeURIComponent(refId)}`;
}

async function getAssigneeEmail(userId: string | null): Promise<string | null> {
  if (!userId) return null;
  const user = await prismadb.users.findUnique({
    where: { id: userId },
    select: { email: true, userStatus: true },
  });
  if (!user?.email) return null;
  if (user.userStatus && user.userStatus !== "ACTIVE") return null;
  return user.email;
}

function staffRecipients(assigneeEmail: string | null): string[] {
  const list = (process.env.CRM_ENQUIRY_ALERT_EMAILS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (assigneeEmail) list.push(assigneeEmail);
  return Array.from(new Set(list));
}

export async function sendEnquiryCreatedEmails(input: {
  enquiry: EnquiryEmailPayload;
  assignedToUserId: string | null;
}): Promise<void> {
  const { enquiry, assignedToUserId } = input;
  const from = process.env.EMAIL_FROM
    ? `${process.env.NEXT_PUBLIC_APP_NAME || "Zencell"} <${process.env.EMAIL_FROM}>`
    : undefined;
  const trackingUrl = enquiry.trackingUrl.startsWith("http")
    ? enquiry.trackingUrl
    : `${appUrl()}${enquiry.trackingUrl.startsWith("/") ? "" : "/"}${enquiry.trackingUrl}`;
  const catalogueUrl = `${appUrl()}/catalogue`;

  // Customer confirmation (only if email provided)
  if (enquiry.email) {
    const subject =
      enquiry.locale === "hi"
        ? `हमने आपकी enquiry प्राप्त कर ली है (${enquiry.refId}) - Zencell`
        : `We received your enquiry (${enquiry.refId}) - Zencell`;
    const html = await render(
      EnquiryConfirmationEmail({
        name: enquiry.name,
        refId: enquiry.refId,
        enquiryType: enquiry.type,
        trackingUrl,
        catalogueUrl,
        locale: enquiry.locale,
      })
    );
    await sendEmail({
      from,
      to: enquiry.email,
      subject,
      text: `${subject}\nReference: ${enquiry.refId}\nTrack: ${trackingUrl}`,
      html,
    });
  }

  // Staff alert
  const assigneeEmail = await getAssigneeEmail(assignedToUserId);
  const recipients = staffRecipients(assigneeEmail);
  if (recipients.length > 0) {
    const subject = `New ${enquiry.type} enquiry ${enquiry.refId} - ${enquiry.name}`;
    const html = await render(
      EnquiryStaffAlertEmail({
        refId: enquiry.refId,
        enquiryType: enquiry.type,
        name: enquiry.name,
        email: enquiry.email,
        mobile: enquiry.mobile,
        state: enquiry.state,
        message: enquiry.message,
        crmUrl: crmEnquiryUrl(enquiry.refId),
      })
    );
    await Promise.all(
      recipients.map((to) =>
        sendEmail({
          from,
          to,
          subject,
          text: `${subject}\nCRM: ${crmEnquiryUrl(enquiry.refId)}`,
          html,
        })
      )
    );
  }
}
