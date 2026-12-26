import resendHelper from "@/lib/resend";

interface EmailOptions {
  from: string | undefined;
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export default async function sendEmail(emailOptions: EmailOptions): Promise<void> {
  try {
    const resend = await resendHelper();
    await resend.emails.send({
      from: emailOptions.from || `${process.env.NEXT_PUBLIC_APP_NAME} <${process.env.EMAIL_FROM}>`,
      to: emailOptions.to,
      subject: emailOptions.subject,
      text: emailOptions.text,
      ...(emailOptions.html ? { html: emailOptions.html } : {}),
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Error occurred while sending email: ${message}`);
  }
}
