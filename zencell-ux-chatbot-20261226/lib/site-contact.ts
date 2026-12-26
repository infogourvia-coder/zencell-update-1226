export const SITE_URL = (
  process.env.NEXT_PUBLIC_APP_URL || "https://www.zencellhealthcare.com"
).replace(/\/$/, "");

export const DEFAULT_PUBLIC_PHONE = "+916395758048";
export const DEFAULT_PUBLIC_PHONE_DISPLAY = "+91 63957 58048";
export const DEFAULT_PUBLIC_WHATSAPP = "916395758048";
export const DEFAULT_PUBLIC_EMAIL = "info@zencellhealthcare.com";

/**
 * Normalizes any phone string to digits suitable for wa.me links.
 * 10-digit Indian mobile numbers and 11-digit numbers starting with 0
 * are prefixed with India country code 91.
 */
export function normalizeWhatsAppDigits(raw?: string | null): string {
  const digits = (raw ?? "").replace(/\D/g, "");
  if (!digits) return DEFAULT_PUBLIC_WHATSAPP;
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) return `91${digits.slice(1)}`;
  return digits;
}

/**
 * Builds a canonical https://wa.me/... URL with optional pre-filled message.
 */
export function buildWhatsAppHref(raw?: string | null, text?: string): string {
  const digits = normalizeWhatsAppDigits(raw);
  if (text && text.trim()) {
    return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
  }
  return `https://wa.me/${digits}`;
}

/**
 * Builds a canonical tel:+... URI.
 * 10-digit Indian numbers and 11-digit numbers starting with 0 use +91.
 */
export function buildTelHref(raw?: string | null): string {
  const digits = (raw ?? "").replace(/\D/g, "");
  if (!digits) return `tel:${DEFAULT_PUBLIC_PHONE}`;
  if (digits.length === 10) return `tel:+91${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) return `tel:+91${digits.slice(1)}`;
  return `tel:+${digits}`;
}

/**
 * Builds a canonical public path matching `localePrefix: "as-needed"`.
 * English (default locale) uses root paths without `/en`; Hindi uses `/hi`.
 */
export function publicLocalePath(href: string, locale: string = "en"): string {
  if (!href.startsWith("/")) return href;
  let clean = href === "/en" ? "/" : href.startsWith("/en/") ? href.slice(3) : href;
  if (!clean.startsWith("/")) clean = `/${clean}`;
  if (locale === "hi") {
    if (clean === "/hi" || clean.startsWith("/hi/")) return clean;
    return clean === "/" ? "/hi" : `/hi${clean}`;
  }
  return clean;
}

/**
 * Builds an absolute canonical URL for the given public path and locale.
 */
export function canonicalUrl(href: string, locale: string = "en"): string {
  const path = publicLocalePath(href, locale);
  return `${SITE_URL}${path === "/" ? "" : path}` || SITE_URL;
}
