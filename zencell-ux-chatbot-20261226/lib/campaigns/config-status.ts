export interface CampaignConfigStatus {
  resendConfigured: boolean;
  inngestConfigured: boolean;
  appUrlConfigured: boolean;
  missing: string[];
  summary: string | null;
}

export const WHATSAPP_MODE = "CLICK_TO_SEND_MANUAL" as const;

export function resolveAppBaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  const raw =
    env.NEXT_PUBLIC_APP_URL ||
    env.BETTER_AUTH_URL ||
    env.NEXTAUTH_URL ||
    "";
  return raw.trim().replace(/\/+$/, "");
}

export function getCampaignConfigStatus(
  env: NodeJS.ProcessEnv = process.env
): CampaignConfigStatus {
  const missing: string[] = [];
  const hasResendKey = Boolean(env.RESEND_API_KEY?.trim());
  const hasFromEmail = Boolean(env.RESEND_FROM_EMAIL?.trim());
  const hasAppUrl = Boolean(resolveAppBaseUrl(env));
  const hasInngest =
    Boolean(env.INNGEST_EVENT_KEY?.trim()) || env.NODE_ENV === "development";

  if (!hasResendKey) missing.push("RESEND_API_KEY");
  if (!hasFromEmail) missing.push("RESEND_FROM_EMAIL");
  if (!hasAppUrl) missing.push("NEXT_PUBLIC_APP_URL");
  if (!hasInngest) missing.push("INNGEST_EVENT_KEY");

  const resendConfigured = hasResendKey && hasFromEmail;
  const summary =
    missing.length > 0
      ? `Email campaign sending is not fully configured. Missing: ${missing.join(", ")}.`
      : null;

  return {
    resendConfigured,
    inngestConfigured: hasInngest,
    appUrlConfigured: hasAppUrl,
    missing,
    summary,
  };
}

export const REAL_PROVIDER_DELIVERY_EVENTS = new Set([
  "email.delivered",
  "email.bounced",
  "email.complained",
  "email.opened",
  "email.clicked",
  "email.delivery_delayed",
]);
