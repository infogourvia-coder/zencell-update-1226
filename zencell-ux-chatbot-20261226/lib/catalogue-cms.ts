import { z } from "zod";
import { PACKAGING_TYPES } from "@/lib/catalogue";

export const catalogueAdminFormSchema = z.object({
  id: z.string().uuid().optional(),
  code: z.string().trim().min(1, "Product code is required").max(80),
  name: z.string().trim().min(1, "Product name is required").max(260),
  slug: z.string().trim().min(1, "Slug is required").max(200),
  generic_name: z.string().trim().max(300).optional().nullable(),
  strength: z.string().trim().max(150).optional().nullable(),
  // Preserve exact composition text — no trimming of internal formatting.
  composition: z.string().min(1, "Composition is required").max(2000),
  dosage_form: z.string().trim().max(120).optional().nullable(),
  category_slug: z.enum([
    "tablets",
    "capsules",
    "oral-liquids",
    "external-preparations",
    "medicated-soaps",
    "veterinary",
    "veterinary-powder",
  ]),
  packaging: z.enum(PACKAGING_TYPES).optional().nullable(),
  veterinary: z.boolean().default(false),
  exportOnly: z.boolean().default(false),
  manufacturer: z.string().trim().max(240).optional().nullable(),
  licenceRef: z.string().trim().max(240).optional().nullable(),
  approvalDate: z.string().optional().nullable(),
  status: z.enum(["DRAFT", "ACTIVE"]).default("DRAFT"),
  draftReason: z.string().trim().max(120).optional().nullable(),
  duplicateOf: z.array(z.string().trim().max(80)).max(20).optional(),
  featuredRank: z.number().int().min(1).max(30).optional().nullable(),
  image: z.string().trim().max(500).optional().nullable(),
  brand_name: z.string().trim().max(200).optional().nullable(),
  pack_size: z.string().trim().max(160).optional().nullable(),
  seoTitle: z.string().trim().max(200).optional().nullable(),
  seoDescription: z.string().trim().max(500).optional().nullable(),
  remarks: z.string().max(2000).optional().nullable(),
  verifiedAgainstApproval: z.boolean().optional(),
  short_description: z.string().trim().max(1000).optional().nullable(),
});

export type CatalogueAdminFormInput = z.input<typeof catalogueAdminFormSchema>;

export const categoryContentEntrySchema = z.object({
  title: z.string().trim().max(160).optional(),
  intro: z.string().trim().max(1200).optional(),
  seoTitle: z.string().trim().max(200).optional(),
  seoDescription: z.string().trim().max(400).optional(),
});

export const stateContentEntrySchema = z.object({
  intro: z.string().trim().max(1500).optional(),
  highlights: z.string().trim().max(1500).optional(),
  seoTitle: z.string().trim().max(200).optional(),
  seoDescription: z.string().trim().max(400).optional(),
  indexable: z.boolean().optional(),
});

/**
 * Prevents Excel/Sheets CSV formula injection (CWE-1236) and quotes values safely.
 */
export function escapeCsvCell(value: unknown): string {
  let str = value == null ? "" : String(value);
  if (str && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Enforces the Phase 3 verification gate for publishing `needs_verification` draft products.
 */
export function canPublishCatalogueRow(row: {
  draftReason?: string | null;
  verifiedAgainstApproval?: boolean | null;
}, nextVerifiedFlag?: boolean): { ok: true } | { ok: false; error: string } {
  if (row.draftReason === "needs_verification") {
    const isVerified = Boolean(nextVerifiedFlag ?? row.verifiedAgainstApproval);
    if (!isVerified) {
      return {
        ok: false,
        error: 'Publishing a "needs_verification" product requires ticking "Verified against approval letter".',
      };
    }
  }
  return { ok: true };
}

/**
 * Computes which fields changed during a manual CMS edit so imports won't overwrite them.
 */
export function mergeManuallyEditedFields(
  existingLocked: string[] | null | undefined,
  before: Record<string, unknown>,
  after: Record<string, unknown>
): string[] {
  const locked = new Set(existingLocked ?? []);
  const trackable = [
    "code",
    "name",
    "slug",
    "generic_name",
    "strength",
    "composition",
    "dosage_form",
    "category_slug",
    "packaging",
    "veterinary",
    "exportOnly",
    "manufacturer",
    "licenceRef",
    "approvalDate",
    "status",
    "show_on_website",
    "featuredRank",
    "image",
    "brand_name",
    "pack_size",
    "seoTitle",
    "seoDescription",
    "remarks",
  ];
  for (const key of trackable) {
    if (!(key in after)) continue;
    const prev = before[key] instanceof Date ? (before[key] as Date).toISOString() : (before[key] ?? null);
    const next = after[key] instanceof Date ? (after[key] as Date).toISOString() : (after[key] ?? null);
    if (JSON.stringify(prev) !== JSON.stringify(next)) {
      locked.add(key);
    }
  }
  return Array.from(locked);
}
