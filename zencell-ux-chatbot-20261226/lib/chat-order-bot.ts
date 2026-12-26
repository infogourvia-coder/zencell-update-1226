import type { EnquiryType } from "@/lib/enquiries";

export type ChatOrderType = "order" | "manufacturing" | "franchise" | "other";

export type ChatOrderDraft = {
  orderType: ChatOrderType | "";
  product: string;
  quantity: string;
  name: string;
  firm: string;
  phone: string;
  city: string;
  drugLicence: string;
  consent: boolean;
};

export const EMPTY_CHAT_ORDER_DRAFT: ChatOrderDraft = {
  orderType: "",
  product: "",
  quantity: "",
  name: "",
  firm: "",
  phone: "",
  city: "",
  drugLicence: "",
  consent: false,
};

export const CHAT_ORDER_TYPE_LABELS: Record<ChatOrderType, string> = {
  order: "Order request",
  manufacturing: "Third-party manufacturing",
  franchise: "PCD pharma franchise",
  other: "Other trade enquiry",
};

export const CHAT_DRUG_LICENCE_OPTIONS = [
  "Yes, Wholesale Drug Licence ready",
  "Applied / In process",
  "Not yet",
] as const;

export const CHAT_ORDER_STEPS = [
  "orderType",
  "product",
  "quantity",
  "name",
  "firm",
  "phone",
  "city",
  "drugLicence",
  "consent",
] as const;

export type ChatOrderStepKey = (typeof CHAT_ORDER_STEPS)[number];

/** Maps chat enquiry types to existing CRM `crm_Enquiries` enum values (no DB change). */
export function mapChatOrderToEnquiryType(orderType: ChatOrderType | ""): EnquiryType {
  if (orderType === "order" || orderType === "manufacturing") return "BRAND_OWNER";
  return "PCD_FRANCHISE";
}

/** Formats the editable summary shown before submit and sent to CRM / WhatsApp. */
export function buildChatOrderSummary(draft: ChatOrderDraft): string {
  const typeLabel = draft.orderType
    ? CHAT_ORDER_TYPE_LABELS[draft.orderType]
    : "Trade enquiry";
  const lines = [
    `Request type: ${typeLabel}`,
    `Product(s): ${draft.product.trim() || "To be discussed"}`,
    `Quantity: ${draft.quantity.trim() || "To be discussed"}`,
    `Firm / Company: ${draft.firm.trim() || "Not specified"}`,
    `City / State: ${draft.city.trim() || "Not specified"}`,
    `Drug licence status: ${draft.drugLicence || "To be discussed"}`,
    "Note: Trade buyer enquiry via website chat assistant. Orders are confirmed only by our team.",
  ];
  return lines.join("\n");
}

/** Validates whether a draft can be submitted (strict consent + name + phone guard). */
export function validateChatOrderDraft(draft: ChatOrderDraft): {
  ok: boolean;
  error?: string;
} {
  if (!draft.name.trim()) return { ok: false, error: "Please enter your name." };
  const digits = draft.phone.replace(/\D/g, "");
  if (digits.length < 8) return { ok: false, error: "Please enter a valid phone number." };
  if (!draft.consent) {
    return { ok: false, error: "Please tick the consent box before submitting." };
  }
  return { ok: true };
}
