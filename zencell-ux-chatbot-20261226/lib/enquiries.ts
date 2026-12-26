export const ENQUIRY_TYPES = ["PCD_FRANCHISE", "BRAND_OWNER", "EXPORT"] as const;
export type EnquiryType = (typeof ENQUIRY_TYPES)[number];

export const ENQUIRY_SOURCES = [
  "WEBSITE",
  "GOOGLE_ADS",
  "META_ADS",
  "ORGANIC",
  "WHATSAPP",
  "PHONE",
  "INDIAMART",
  "EXHIBITION",
  "REFERRAL",
  "OTHER",
] as const;
export type EnquirySource = (typeof ENQUIRY_SOURCES)[number];

export const CUSTOMER_VISIBLE_STATUSES = [
  "RECEIVED",
  "UNDER_REVIEW",
  "QUOTATION_AGREEMENT",
  "CLOSED",
] as const;
export type CustomerVisibleStatus = (typeof CUSTOMER_VISIBLE_STATUSES)[number];

export const ENQUIRY_TYPE_LABELS: Record<EnquiryType, string> = {
  PCD_FRANCHISE: "PCD Franchise",
  BRAND_OWNER: "Brand Owner / Third-Party",
  EXPORT: "Export",
};

export const ENQUIRY_SOURCE_LABELS: Record<EnquirySource, string> = {
  WEBSITE: "Website",
  GOOGLE_ADS: "Google Ads",
  META_ADS: "Meta Ads",
  ORGANIC: "Organic",
  WHATSAPP: "WhatsApp",
  PHONE: "Phone",
  INDIAMART: "IndiaMART",
  EXHIBITION: "Exhibition",
  REFERRAL: "Referral",
  OTHER: "Other",
};

export const CUSTOMER_VISIBLE_STATUS_LABELS: Record<CustomerVisibleStatus, string> = {
  RECEIVED: "Received",
  UNDER_REVIEW: "Under review",
  QUOTATION_AGREEMENT: "Quotation / Agreement",
  CLOSED: "Closed",
};

export const DEFAULT_ENQUIRY_STAGES: Record<EnquiryType, string[]> = {
  PCD_FRANCHISE: [
    "New",
    "Documents Check",
    "Area Check",
    "Agreement Sent",
    "Agreement Signed",
    "First Order Placed",
    "Lost",
  ],
  BRAND_OWNER: [
    "New",
    "Requirement Review",
    "Quotation Sent",
    "Sample Sent",
    "Negotiation",
    "Order Placed",
    "Lost",
  ],
  EXPORT: [
    "New",
    "Requirement Review",
    "Quotation Sent",
    "Documentation",
    "Shipment",
    "Closed Won",
    "Lost",
  ],
};

export function normalizeEmail(email?: string | null) {
  const v = (email ?? "").trim().toLowerCase();
  return v || null;
}

export function normalizeMobile(mobile?: string | null) {
  const digits = (mobile ?? "").replace(/\D/g, "");
  if (!digits) return null;
  // Keep last 10 digits for Indian numbers; otherwise full digits.
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function makeTrackingToken(): string {
  // 24 bytes url-safe base64-ish token
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Buffer.from(bytes)
    .toString("base64url");
}

export function makeRefId(): string {
  const year = new Date().getFullYear();
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 100000;
  return `ZH-${year}-${String(n).padStart(5, "0")}`;
}

export function isLostStage(stage: string) {
  const s = stage.toLowerCase();
  return s.includes("lost") || s.includes("closed lost");
}

export function isWonStage(stage: string) {
  const s = stage.toLowerCase();
  return s.includes("won") || s.includes("order placed") || s.includes("shipment") || s.includes("signed");
}
