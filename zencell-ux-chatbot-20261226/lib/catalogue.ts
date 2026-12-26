import { z } from "zod";

export const CATALOGUE_CATEGORIES = [
  { slug: "tablets", name: "Tablets", order: 1, intro: "Browse our approved tablet formulations across therapeutic segments for PCD franchise, third-party manufacturing, and export enquiries." },
  { slug: "capsules", name: "Capsules", order: 2, intro: "Explore hard-gelatin and specialty capsule formulations available for business partnerships and contract manufacturing." },
  { slug: "oral-liquids", name: "Oral Liquids", order: 3, intro: "Syrups, suspensions, and oral drops prepared for professional distribution and third-party manufacturing enquiries." },
  { slug: "external-preparations", name: "External Preparations", order: 4, intro: "Topical creams, ointments, gels, lotions, and dusting powders available under your brand name." },
  { slug: "medicated-soaps", name: "Medicated Soaps", order: 5, intro: "Dermatological medicated bar soaps formulated for B2B third-party manufacturing and franchise supply." },
  { slug: "veterinary", name: "Veterinary", order: 6, intro: "Dedicated veterinary boluses, tablets, liquids, and topical formulations. For veterinary use only." },
  { slug: "veterinary-powder", name: "Veterinary Powder", order: 7, intro: "Veterinary oral and water-soluble powder formulations for livestock care partners." },
] as const;

export const MOCKUP_PAGE_CAPTION =
  "Illustrative packaging. We can deliver this formulation under your brand name. Final pack design and availability are confirmed at order.";

export function getMockupAlt(name: string): string {
  return `${name} packaging mock-up by Zencell Healthcare`;
}

export function getProductImageSrc(product: {
  image?: string | null;
  code?: string | null;
  website_images?: string[] | null;
}): string | null {
  if (product.image?.trim()) return product.image.trim();
  if (product.website_images && product.website_images[0]?.trim()) return product.website_images[0].trim();
  if (product.code?.trim()) return `/products/${product.code.trim().toLowerCase()}.webp`;
  return null;
}

/**
 * Extracts explicit pharmacopoeia standard mentions (IP, BP, USP, Vet) from name/composition.
 * Never guesses or invents standards.
 */
export function extractPharmacopoeia(name?: string | null, composition?: string | null): string | null {
  const text = `${name ?? ""} ${composition ?? ""}`;
  const found: string[] = [];
  if (/\bI\.?P\.?\b/.test(text)) found.push("IP");
  if (/\bB\.?P\.?\b/.test(text)) found.push("BP");
  if (/\bU\.?S\.?P\.?\b/.test(text)) found.push("USP");
  return found.length > 0 ? found.join(" / ") : null;
}

export type CatalogueCategorySlug = (typeof CATALOGUE_CATEGORIES)[number]["slug"];

export const CATALOGUE_CATEGORY_MAP = new Map<string, (typeof CATALOGUE_CATEGORIES)[number]>(
  CATALOGUE_CATEGORIES.map((c) => [c.slug, c])
);

export const PACKAGING_TYPES = [
  "alu-alu-strip-box",
  "bolus-strip-box",
  "bottle-carton",
  "dropper-bottle-carton",
  "tube-carton",
  "soap-wrapper-carton",
  "powder-container-carton",
] as const;

export type PackagingType = (typeof PACKAGING_TYPES)[number];

/**
 * Normalizes composition text strictly for matching / deduplication.
 * NEVER store the normalized form as the display composition — always preserve verbatim text.
 */
export function normalizeComposition(raw?: string | null): string {
  return (raw ?? "")
    .toLowerCase()
    .replace(/\b(each\s+(film\s+coated\s+|uncoated\s+|chewable\s+|dispersible\s+|sustained\s+release\s+|hard\s+gelatin\s+|soft\s+gelatin\s+)?(tablet|capsule|bolus|5\s*ml|10\s*ml|ml|gm|g)\s+contains:?)\b/gi, "")
    .replace(/\b(excipients?\s+q\.?s\.?|color:[^)]*|colour:[^)]*)\b/gi, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export const catalogueProductInputSchema = z.object({
  code: z.string().trim().min(1),
  name: z.string().trim().min(1),
  slug: z.string().trim().min(1),
  generic: z.string().nullable().optional(),
  strength: z.string().nullable().optional(),
  /** Copied verbatim — never trimmed/rewritten beyond exact JSON string value. */
  composition: z.string().min(1),
  form: z.string().nullable().optional(),
  category: z.enum([
    "tablets",
    "capsules",
    "oral-liquids",
    "external-preparations",
    "medicated-soaps",
    "veterinary",
    "veterinary-powder",
  ]),
  packaging: z.enum(PACKAGING_TYPES),
  veterinary: z.boolean().default(false),
  exportOnly: z.boolean().default(false),
  manufacturer: z.string().nullable().optional(),
  licenceRef: z.string().nullable().optional(),
  approvalDate: z.string().nullable().optional(),
  status: z.enum(["draft", "published"]),
  draftReason: z.string().nullable().optional(),
  duplicateOf: z.array(z.string()).default([]),
  featuredRank: z.number().int().positive().nullable().optional(),
  image: z.string().nullable().optional(),
  brandName: z.string().nullable().optional(),
  packSize: z.string().nullable().optional(),
  seoTitle: z.string().nullable().optional(),
  seoDescription: z.string().nullable().optional(),
  remarks: z.string().nullable().optional(),
});

export type CatalogueProductInput = z.infer<typeof catalogueProductInputSchema>;

/**
 * Existing DB row shape used during import planning/matching.
 */
export type ExistingProductRecord = {
  id: string;
  code: string | null;
  sku: string | null;
  slug: string | null;
  name: string;
  generic_name: string | null;
  strength: string | null;
  composition: string | null;
  normalizedComposition: string | null;
  dosage_form: string | null;
  category_slug: string | null;
  packaging: string | null;
  veterinary: boolean;
  exportOnly: boolean;
  manufacturer: string | null;
  licenceRef: string | null;
  approvalDate: Date | null;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  show_on_website: boolean;
  draftReason: string | null;
  duplicateOf: string[];
  featuredRank: number | null;
  image: string | null;
  brand_name: string | null;
  pack_size: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  remarks: string | null;
  manuallyEditedFields: string[];
  deletedAt: Date | null;
};

export type ImportOperation =
  | { action: "create"; code: string; data: Record<string, unknown> }
  | { action: "update"; code: string; id: string; matchedBy: "code" | "sku" | "slug" | "composition"; changedFields: string[]; data: Record<string, unknown> }
  | { action: "skip"; code: string; id: string; matchedBy: "code" | "sku" | "slug" | "composition"; reason: string };

export type ImportPlanSummary = {
  total: number;
  created: number;
  updated: number;
  skipped: number;
  published: number;
  draft: number;
  byCategory: Record<string, number>;
  operations: ImportOperation[];
};

/**
 * Maps a validated JSON entry onto crm_Products column names.
 * Leaves brand_name and pack_size empty (null) when blank in JSON.
 * Copies composition verbatim.
 */
export function mapInputToDbFields(item: CatalogueProductInput): Record<string, unknown> {
  const approvalDate =
    item.approvalDate && !Number.isNaN(Date.parse(item.approvalDate))
      ? new Date(`${item.approvalDate.slice(0, 10)}T00:00:00.000Z`)
      : null;

  const isPublished = item.status === "published" && !item.draftReason;

  return {
    code: item.code,
    sku: item.code,
    name: item.name,
    slug: item.slug,
    generic_name: item.generic ?? null,
    strength: item.strength ?? null,
    composition: item.composition, // exact verbatim copy
    normalizedComposition: normalizeComposition(item.composition),
    dosage_form: item.form ?? null,
    category_slug: item.category,
    packaging: item.packaging,
    veterinary: Boolean(item.veterinary),
    exportOnly: Boolean(item.exportOnly),
    manufacturer: item.manufacturer ?? null,
    licenceRef: item.licenceRef ?? null,
    approvalDate,
    status: isPublished ? "ACTIVE" : "DRAFT",
    show_on_website: isPublished,
    draftReason: item.draftReason ?? null,
    duplicateOf: item.duplicateOf ?? [],
    featuredRank: item.featuredRank ?? null,
    image: item.image ?? null,
    brand_name: item.brandName ? item.brandName : null,
    pack_size: item.packSize ? item.packSize : null,
    seoTitle: item.seoTitle ?? null,
    seoDescription: item.seoDescription ?? null,
    remarks: item.remarks ?? null,
  };
}

function valuesEqual(a: unknown, b: unknown): boolean {
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  if (a instanceof Date || b instanceof Date) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((v, i) => v === b[i]);
  }
  return (a ?? null) === (b ?? null);
}

/**
 * Pure, deterministic import planner:
 * - Matches existing rows in priority order: code -> sku -> slug -> normalizedComposition.
 * - Never overwrites fields listed in `existing.manuallyEditedFields`.
 * - Never auto-publishes a row that is `draft` in JSON OR currently `DRAFT` / has `draftReason` in DB.
 * - Idempotent: running twice produces `created: 0, updated: 0, skipped: N`.
 */
export function planProductImport(
  rawItems: unknown[],
  existingRows: ExistingProductRecord[]
): ImportPlanSummary {
  const items = rawItems.map((r) => catalogueProductInputSchema.parse(r));

  const byCode = new Map<string, ExistingProductRecord>();
  const bySku = new Map<string, ExistingProductRecord>();
  const bySlug = new Map<string, ExistingProductRecord>();
  const byComp = new Map<string, ExistingProductRecord>();
  const claimedIds = new Set<string>();

  for (const row of existingRows) {
    if (row.code) byCode.set(row.code.toLowerCase(), row);
    if (row.sku) bySku.set(row.sku.toLowerCase(), row);
    if (row.slug) bySlug.set(row.slug.toLowerCase(), row);
    const normComp = row.normalizedComposition || normalizeComposition(row.composition);
    if (normComp && !byComp.has(normComp)) {
      byComp.set(normComp, row);
    }
  }

  const byCategory: Record<string, number> = {};
  let created = 0;
  let updated = 0;
  let skipped = 0;
  let published = 0;
  let draft = 0;
  const operations: ImportOperation[] = [];

  for (const item of items) {
    byCategory[item.category] = (byCategory[item.category] || 0) + 1;
    const mapped = mapInputToDbFields(item);
    const isJsonDraft = item.status !== "published" || Boolean(item.draftReason);
    if (isJsonDraft) draft++;
    else published++;

    let existing: ExistingProductRecord | undefined;
    let matchedBy: "code" | "sku" | "slug" | "composition" = "code";

    const cCode = item.code.toLowerCase();
    const cSlug = item.slug.toLowerCase();
    const cComp = String(mapped.normalizedComposition || "");

    if (byCode.has(cCode) && !claimedIds.has(byCode.get(cCode)!.id)) {
      existing = byCode.get(cCode);
      matchedBy = "code";
    } else if (bySku.has(cCode) && !claimedIds.has(bySku.get(cCode)!.id)) {
      existing = bySku.get(cCode);
      matchedBy = "sku";
    } else if (bySlug.has(cSlug) && !claimedIds.has(bySlug.get(cSlug)!.id)) {
      existing = bySlug.get(cSlug);
      matchedBy = "slug";
    } else if (cComp && byComp.has(cComp) && !claimedIds.has(byComp.get(cComp)!.id)) {
      existing = byComp.get(cComp);
      matchedBy = "composition";
    }

    if (!existing) {
      created++;
      operations.push({ action: "create", code: item.code, data: mapped });
      continue;
    }

    claimedIds.add(existing.id);

    const lockedFields = new Set(existing.manuallyEditedFields || []);
    const patch: Record<string, unknown> = {};
    const changedFields: string[] = [];

    // Hard safety rule: NEVER auto-publish a draft (from JSON or already draft/flagged in DB).
    const existingIsDraft = existing.status === "DRAFT" || Boolean(existing.draftReason);
    const blockPublish = isJsonDraft || existingIsDraft;

    for (const [key, nextVal] of Object.entries(mapped)) {
      if (lockedFields.has(key)) continue;
      if (key === "sku" && existing.sku && existing.sku !== item.code) continue; // preserve custom CRM SKU
      if (blockPublish && (key === "status" || key === "show_on_website")) {
        // Keep existing DRAFT state; only force down if JSON says draft
        if (isJsonDraft) {
          const curVal = (existing as Record<string, unknown>)[key];
          if (!valuesEqual(curVal, nextVal)) {
            patch[key] = nextVal;
            changedFields.push(key);
          }
        }
        continue;
      }

      const curVal = (existing as Record<string, unknown>)[key];
      if (!valuesEqual(curVal, nextVal)) {
        patch[key] = nextVal;
        changedFields.push(key);
      }
    }

    if (changedFields.length === 0) {
      skipped++;
      operations.push({
        action: "skip",
        code: item.code,
        id: existing.id,
        matchedBy,
        reason: "Already up to date",
      });
    } else {
      updated++;
      operations.push({
        action: "update",
        code: item.code,
        id: existing.id,
        matchedBy,
        changedFields,
        data: patch,
      });
    }
  }

  return {
    total: items.length,
    created,
    updated,
    skipped,
    published,
    draft,
    byCategory,
    operations,
  };
}

/**
 * STRICT PUBLIC ALLOWLISTS — NEVER include remarks, draftReason, duplicateOf,
 * manuallyEditedFields, verifiedAgainstApproval, unit_price, unit_cost, mrp, or ptr.
 */
export const PUBLIC_PRODUCT_LIST_SELECT = {
  id: true,
  code: true,
  name: true,
  slug: true,
  generic_name: true,
  short_description: true,
  dosage_form: true,
  strength: true,
  pack_size: true,
  brand_name: true,
  therapeutic_category: true,
  category_slug: true,
  composition: true,
  packaging: true,
  veterinary: true,
  exportOnly: true,
  featuredRank: true,
  image: true,
  website_images: true,
  seoTitle: true,
  seoDescription: true,
  category: { select: { name: true } },
} as const;

export const PUBLIC_PRODUCT_DETAIL_SELECT = {
  ...PUBLIC_PRODUCT_LIST_SELECT,
  description: true,
  manufacturer: true,
  licenceRef: true,
  approvalDate: true,
  hsn_code: true,
  schedule: true,
  shelf_life: true,
  brochure_key: true,
  updatedAt: true,
} as const;

export const INTERNAL_ONLY_PRODUCT_FIELDS = [
  "remarks",
  "draftReason",
  "duplicateOf",
  "manuallyEditedFields",
  "verifiedAgainstApproval",
  "unit_price",
  "unit_cost",
  "mrp",
  "ptr",
] as const;
