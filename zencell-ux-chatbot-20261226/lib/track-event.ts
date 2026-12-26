export type TrackEventName =
  | "form_submit"
  | "quote_click"
  | "whatsapp_click"
  | "call_click"
  | "enquiry_submit"
  | "catalogue_download";

type TrackParams = Record<string, unknown>;

declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
    fbq?: (...args: any[]) => void;
  }
}

function hasConsentGranted(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem("zc_consent") === "granted";
  } catch {
    return false;
  }
}

export function trackEvent(name: TrackEventName, params: TrackParams = {}) {
  if (typeof window === "undefined") return;
  if (!hasConsentGranted()) return;

  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event: name, ...params });
  if (name === "form_submit" || name === "enquiry_submit") {
    window.dataLayer.push({ event: "generate_lead", ...params });
  }

  if (typeof window.fbq === "function") {
    if (name === "form_submit" || name === "enquiry_submit") {
      window.fbq("track", "Lead", { content_name: (params.enquiry_type as string) || "enquiry" });
    } else {
      window.fbq("trackCustom", name, params);
    }
  }
}
