"use server";
import { getSession } from "@/lib/auth-server";
import resendHelper from "@/lib/resend";

export async function sendFeedback(data: { feedback: string }) {
  const session = await getSession();
  if (!session) return { error: "Unauthorized" };

  const { feedback } = data;
  if (!feedback) return { error: "Missing feedback" };

  let resend;
  try {
    resend = await resendHelper();
  } catch (error: any) {
    return { error: error?.message || "Resend API key is not configured" };
  }

  const toEmail =
    process.env.CRM_ENQUIRY_ALERT_EMAILS?.split(",")[0]?.trim() || process.env.EMAIL_FROM;
  if (!toEmail || !process.env.EMAIL_FROM) {
    return { error: "Feedback recipient email is not configured" };
  }

  try {
    await resend.emails.send({
      from: `${process.env.NEXT_PUBLIC_APP_NAME || "ZenCell CRM"} <${process.env.EMAIL_FROM}>`,
      to: toEmail,
      subject: "New Feedback from: " + (process.env.NEXT_PUBLIC_APP_URL || "ZenCell CRM"),
      text: feedback,
    });
    return { success: true };
  } catch (error) {
    console.log("[FEEDBACK_SEND]", error);
    return { error: "Failed to send feedback" };
  }
}
