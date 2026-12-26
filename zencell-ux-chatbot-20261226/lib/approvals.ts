export type DefaultApprovalCategory = {
  key: string;
  label_en: string;
  label_hi: string;
  subtitle_en: string;
  subtitle_hi: string;
  imageSrc: string;
};

export const DEFAULT_APPROVAL_CATEGORIES: DefaultApprovalCategory[] = [
  {
    key: "tablet",
    label_en: "Tablets",
    label_hi: "टैबलेट्स",
    subtitle_en: "Verified tablet compositions, strengths, and packing details.",
    subtitle_hi: "सत्यापित टैबलेट संरचनाएं, शक्ति और पैकिंग विवरण।",
    imageSrc: "/images/site/category-tablet.webp",
  },
  {
    key: "capsule",
    label_en: "Capsules",
    label_hi: "कैप्सूल्स",
    subtitle_en: "Hard-gelatin and specialty capsule formulations.",
    subtitle_hi: "हार्ड-जिलेटिन और विशेष कैप्सूल फ़ॉर्मूलेशन।",
    imageSrc: "/images/site/category-capsule.webp",
  },
  {
    key: "ointment",
    label_en: "Ointments",
    label_hi: "ऑइंटमेंट्स",
    subtitle_en: "Topical ointments and creams for professional evaluation.",
    subtitle_hi: "पेशेवर मूल्यांकन के लिए टॉपिकल ऑइंटमेंट और क्रीम।",
    imageSrc: "/images/site/category-ointment.webp",
  },
  {
    key: "veterinary",
    label_en: "Veterinary",
    label_hi: "वेटरनरी",
    subtitle_en: "Dedicated veterinary formulation list with documentation support.",
    subtitle_hi: "दस्तावेज़ीकरण सहायता के साथ समर्पित पशु चिकित्सा सूची।",
    imageSrc: "/images/site/category-veterinary.webp",
  },
];

/** Legacy 8-column header list kept for backwards compatibility with Phase 4 tests. */
export const APPROVAL_IMPORT_COLUMNS = [
  "category",
  "composition",
  "strength",
  "form",
  "pack_size",
  "approval_ref",
  "approval_status",
  "notes",
] as const;

/** Phase 15 official 15-column Excel template headers for bulk product approvals. */
export const APPROVAL_EXCEL_TEMPLATE_COLUMNS = [
  "Product Code",
  "Product Name",
  "Brand Name",
  "Generic Name",
  "Strength",
  "Dosage Form",
  "Pack Size",
  "Composition",
  "Manufacturer",
  "Manufacturing Licence Reference",
  "Approval Reference Number",
  "Approval Date",
  "Validity Date",
  "Approval Status",
  "Remarks",
] as const;

export const ALLOWED_APPROVAL_STATUSES = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "ON_HOLD",
  "DRAFT",
] as const;
export type ProductApprovalStatus = (typeof ALLOWED_APPROVAL_STATUSES)[number];

export function normalizeApprovalStatusValue(raw?: string | null): string {
  const s = (raw ?? "").trim().toUpperCase().replace(/\s+/g, "_");
  if (!s) return "PENDING";
  if (s === "HOLD" || s === "ONHOLD") return "ON_HOLD";
  if (s === "APPROVE") return "APPROVED";
  if (s === "REJECT") return "REJECTED";
  return s;
}

export function normalizeApprovalCategory(raw: string | null | undefined): string {
  const cleaned = (raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (cleaned === "tablets" || cleaned === "tab" || cleaned === "tablet") return "tablet";
  if (cleaned === "capsules" || cleaned === "cap" || cleaned === "capsule") return "capsule";
  if (cleaned === "ointments" || cleaned === "cream" || cleaned === "creams" || cleaned === "gel") return "ointment";
  if (cleaned === "vet" || cleaned === "veterinary-products" || cleaned === "veterinary") return "veterinary";
  return cleaned;
}

export function parseApprovalDate(raw?: string | null): { ok: true; date: Date | null } | { ok: false; error: string } {
  const s = (raw ?? "").trim();
  if (!s) return { ok: true, date: null };

  // YYYY-MM-DD
  const isoMatch = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const d = new Date(Date.UTC(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3])));
    if (!Number.isNaN(d.getTime())) return { ok: true, date: d };
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const d = new Date(Date.UTC(year, month - 1, day));
      if (!Number.isNaN(d.getTime())) return { ok: true, date: d };
    }
    return { ok: false, error: `Invalid date "${s}". Use YYYY-MM-DD or DD/MM/YYYY.` };
  }

  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) return { ok: true, date: parsed };

  return { ok: false, error: `Invalid date "${s}". Use YYYY-MM-DD or DD/MM/YYYY.` };
}

export type ParsedApprovalImportRow = {
  rowNumber: number;
  product_code: string | null;
  product_name: string | null;
  brand_name: string | null;
  generic_name: string | null;
  category: string;
  composition: string;
  strength: string | null;
  form: string | null;
  pack_size: string | null;
  manufacturer: string | null;
  mfg_licence_ref: string | null;
  approval_ref: string | null;
  approval_date: string | null;
  validity_date: string | null;
  approval_status: string;
  notes: string | null;
  classification?: "VALID" | "DUPLICATE" | "EXISTING" | "INVALID" | "REVIEW";
  issues?: string[];
};

export type ApprovalImportError = {
  rowNumber: number;
  column: string;
  message: string;
};

/**
 * Legacy-compatible validator (Phase 4 & Phase 15 headers supported seamlessly).
 */
export function validateApprovalImportRows(
  records: Record<string, string>[],
  existingKeys?: {
    productCodes?: Set<string>;
    approvalRefs?: Set<string>;
    compositionStrength?: Set<string>;
  }
): {
  valid: ParsedApprovalImportRow[];
  errors: ApprovalImportError[];
  allRows: ParsedApprovalImportRow[];
  summary: {
    total: number;
    valid: number;
    duplicates: number;
    invalid: number;
    existing: number;
    review: number;
  };
} {
  const valid: ParsedApprovalImportRow[] = [];
  const errors: ApprovalImportError[] = [];
  const allRows: ParsedApprovalImportRow[] = [];

  const seenCodes = new Set<string>();
  const seenRefs = new Set<string>();
  const seenComp = new Set<string>();

  let duplicateCount = 0;
  let invalidCount = 0;
  let existingCount = 0;
  let reviewCount = 0;

  records.forEach((raw, idx) => {
    const rowNumber = idx + 2; // 1-indexed + header row
    const norm: Record<string, string> = {};
    for (const [k, v] of Object.entries(raw || {})) {
      norm[k.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "")] = String(v ?? "").trim();
    }

    const rowIssues: string[] = [];
    const product_code = norm.product_code || norm.sku || null;
    const product_name = norm.product_name || norm.brand_name || null;
    const brand_name = norm.brand_name || null;
    const generic_name = norm.generic_name || null;
    const form = norm.dosage_form || norm.form || null;
    const categoryRaw = norm.category || form || "";
    const category = normalizeApprovalCategory(categoryRaw);
    const composition = norm.composition || generic_name || "";
    const strength = norm.strength || null;
    const pack_size = norm.pack_size || null;
    const manufacturer = norm.manufacturer || null;
    const mfg_licence_ref = norm.manufacturing_licence_reference || norm.mfg_licence_ref || null;
    const approval_ref = norm.approval_reference_number || norm.approval_ref || null;
    const rawStatus = norm.approval_status || "";
    const approval_status = rawStatus ? normalizeApprovalStatusValue(rawStatus) : "Approved";
    const notes = norm.remarks || norm.notes || null;

    if (!category) {
      errors.push({ rowNumber, column: "category", message: "Category is required" });
      rowIssues.push("Category or Dosage Form is required");
    }
    if (!composition) {
      errors.push({ rowNumber, column: "composition", message: "Composition is required" });
      rowIssues.push("Composition is required");
    }

    let approval_date: string | null = null;
    if (norm.approval_date) {
      const ad = parseApprovalDate(norm.approval_date);
      if (!ad.ok) {
        errors.push({ rowNumber, column: "approval_date", message: ad.error });
        rowIssues.push(ad.error);
      } else if (ad.date) {
        approval_date = ad.date.toISOString();
      }
    }

    let validity_date: string | null = null;
    if (norm.validity_date) {
      const vd = parseApprovalDate(norm.validity_date);
      if (!vd.ok) {
        errors.push({ rowNumber, column: "validity_date", message: vd.error });
        rowIssues.push(vd.error);
      } else if (vd.date) {
        validity_date = vd.date.toISOString();
      }
    }

    if (approval_date && validity_date && new Date(validity_date) < new Date(approval_date)) {
      const msg = "Validity Date cannot be earlier than Approval Date";
      errors.push({ rowNumber, column: "validity_date", message: msg });
      rowIssues.push(msg);
    }

    const codeKey = product_code ? product_code.toLowerCase() : "";
    const refKey = approval_ref ? approval_ref.toLowerCase() : "";
    const compKey = composition ? `${composition.toLowerCase()}|${(strength || "").toLowerCase()}` : "";

    let isDuplicate = false;
    if (codeKey && seenCodes.has(codeKey)) {
      isDuplicate = true;
      errors.push({ rowNumber, column: "product_code", message: `Duplicate Product Code "${product_code}" in file` });
      rowIssues.push(`Duplicate Product Code "${product_code}" in file`);
    }
    if (refKey && seenRefs.has(refKey)) {
      isDuplicate = true;
      errors.push({ rowNumber, column: "approval_ref", message: `Duplicate Approval Ref "${approval_ref}" in file` });
      rowIssues.push(`Duplicate Approval Ref "${approval_ref}" in file`);
    }
    if (!codeKey && !refKey && compKey && seenComp.has(compKey)) {
      isDuplicate = true;
      rowIssues.push("Duplicate composition + strength in file");
    }

    let isExisting = false;
    if (existingKeys) {
      if (codeKey && existingKeys.productCodes?.has(codeKey)) {
        isExisting = true;
        rowIssues.push(`Product Code "${product_code}" already exists in database`);
      }
      if (refKey && existingKeys.approvalRefs?.has(refKey)) {
        isExisting = true;
        rowIssues.push(`Approval Ref "${approval_ref}" already exists in database`);
      }
      if (!codeKey && !refKey && compKey && existingKeys.compositionStrength?.has(compKey)) {
        isExisting = true;
        rowIssues.push("Composition + strength already exists in database");
      }
    }

    if (codeKey) seenCodes.add(codeKey);
    if (refKey) seenRefs.add(refKey);
    if (compKey) seenComp.add(compKey);

    let classification: ParsedApprovalImportRow["classification"] = "VALID";
    if (!category || !composition || (approval_date === null && norm.approval_date) || (validity_date === null && norm.validity_date) || (approval_date && validity_date && new Date(validity_date) < new Date(approval_date))) {
      classification = "INVALID";
      invalidCount++;
    } else if (isDuplicate) {
      classification = "DUPLICATE";
      duplicateCount++;
    } else if (isExisting) {
      classification = "EXISTING";
      existingCount++;
    } else if (approval_status !== "APPROVED" && approval_status !== "Approved") {
      classification = "REVIEW";
      reviewCount++;
    }

    const rowObj: ParsedApprovalImportRow = {
      rowNumber,
      product_code,
      product_name,
      brand_name,
      generic_name,
      category: category || "",
      composition,
      strength,
      form,
      pack_size,
      manufacturer,
      mfg_licence_ref,
      approval_ref,
      approval_date,
      validity_date,
      approval_status: rawStatus ? approval_status : "Approved",
      notes,
      classification,
      issues: rowIssues,
    };

    allRows.push(rowObj);
    if (classification === "VALID" || classification === "REVIEW") {
      valid.push(rowObj);
    }
  });

  return {
    valid,
    errors,
    allRows,
    summary: {
      total: records.length,
      valid: valid.length,
      duplicates: duplicateCount,
      invalid: invalidCount,
      existing: existingCount,
      review: reviewCount,
    },
  };
}
