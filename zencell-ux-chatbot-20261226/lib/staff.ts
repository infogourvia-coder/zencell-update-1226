export const STAFF_DEPARTMENTS = [
  "RM",
  "PM",
  "PRODUCTION",
  "QC",
  "QA",
  "DISPATCH",
  "SALES",
  "ACCOUNTS",
] as const;

export type StaffDepartment = (typeof STAFF_DEPARTMENTS)[number];

export const STAFF_DEPARTMENT_LABELS: Record<StaffDepartment, string> = {
  RM: "Raw Material (RM)",
  PM: "Packing Material (PM)",
  PRODUCTION: "Production",
  QC: "Quality Control (QC)",
  QA: "Quality Assurance (QA)",
  DISPATCH: "Dispatch",
  SALES: "Sales",
  ACCOUNTS: "Accounts",
};

/**
 * Normalizes a WhatsApp phone number to E.164 format, defaulting 10-digit
 * Indian mobile numbers (and 0-prefixed 11-digit or 91-prefixed 12-digit) to +91.
 */
export function normalizeWhatsAppNumber(
  input?: string | null
): { ok: true; value: string | null } | { ok: false; error: string } {
  const raw = (input ?? "").trim();
  if (!raw) return { ok: true, value: null };

  const cleaned = raw.replace(/[\s\-().]/g, "");
  if (!/^\+?\d+$/.test(cleaned)) {
    return {
      ok: false,
      error: "Invalid WhatsApp number. Use digits only, e.g. +919876543210.",
    };
  }

  const digits = cleaned.startsWith("+") ? cleaned.slice(1) : cleaned;

  // 10-digit Indian mobile number
  if (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) {
    return { ok: true, value: `+91${digits}` };
  }

  // Leading-0 11-digit Indian mobile number
  if (digits.length === 11 && /^0[6-9]\d{9}$/.test(digits)) {
    return { ok: true, value: `+91${digits.slice(1)}` };
  }

  // 91-prefixed 12-digit Indian mobile number
  if (digits.length === 12 && /^91[6-9]\d{9}$/.test(digits)) {
    return { ok: true, value: `+${digits}` };
  }

  // International E.164 with explicit + prefix (8 to 15 digits)
  if (cleaned.startsWith("+") && digits.length >= 8 && digits.length <= 15 && !digits.startsWith("0")) {
    return { ok: true, value: `+${digits}` };
  }

  return {
    ok: false,
    error: "Invalid WhatsApp number. Enter a 10-digit Indian number or E.164 format (+91...).",
  };
}

export function parseDepartment(input?: string | null): StaffDepartment | null {
  const val = (input ?? "").trim().toUpperCase();
  if (!val) return null;
  if ((STAFF_DEPARTMENTS as readonly string[]).includes(val)) {
    return val as StaffDepartment;
  }
  // Common friendly aliases from Excel sheets
  if (val === "RAW MATERIAL" || val === "RAW MATERIALS") return "RM";
  if (val === "PACKING MATERIAL" || val === "PACKING MATERIALS" || val === "PACKAGING") return "PM";
  if (val === "PROD" || val === "MANUFACTURING") return "PRODUCTION";
  if (val === "QUALITY CONTROL") return "QC";
  if (val === "QUALITY ASSURANCE") return "QA";
  if (val === "LOGISTICS" || val === "SHIPPING") return "DISPATCH";
  if (val === "ACCOUNTING" || val === "FINANCE") return "ACCOUNTS";
  return null;
}

export function canViewWhatsAppNumber(
  viewerRole: string | null | undefined,
  viewerId: string | null | undefined,
  targetUserId: string
): boolean {
  if (viewerRole === "admin" || viewerRole === "manager") return true;
  return Boolean(viewerId && viewerId === targetUserId);
}

export function parseBooleanFlag(input?: string | null): boolean | null {
  const val = (input ?? "").trim().toLowerCase();
  if (!val) return null;
  if (["yes", "y", "true", "1", "active", "consented"].includes(val)) return true;
  if (["no", "n", "false", "0", "inactive"].includes(val)) return false;
  return null;
}
