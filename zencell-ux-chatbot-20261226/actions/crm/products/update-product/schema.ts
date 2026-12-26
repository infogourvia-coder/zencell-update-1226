import { z } from "zod";

export const UpdateProduct = z.object({
  id: z.string(),
  name: z.string().min(1).max(255).optional(),
  description: z.string().optional(),
  sku: z.string().max(100).optional(),
  type: z.enum(["PRODUCT", "SERVICE"]).optional(),
  status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).optional(),
  unit_price: z.string().optional(),
  unit_cost: z.string().optional(),
  currency: z.string().length(3).optional(),
  tax_rate: z.string().optional(),
  unit: z.string().max(50).optional(),
  is_recurring: z.boolean().optional(),
  billing_period: z.enum(["MONTHLY", "QUARTERLY", "ANNUALLY", "ONE_TIME"]).optional().nullable(),
  categoryId: z.string().optional().nullable(),
  // Pharma (Phase 2)
  composition: z.string().max(500).optional().nullable(),
  dosage_form: z.string().max(100).optional().nullable(),
  strength: z.string().max(100).optional().nullable(),
  pack_size: z.string().max(100).optional().nullable(),
  therapeutic_category: z.string().max(200).optional().nullable(),
  mrp: z.string().optional().nullable(),
  ptr: z.string().optional().nullable(),
  hsn_code: z.string().max(50).optional().nullable(),
  schedule: z.string().max(50).optional().nullable(),
  shelf_life: z.string().max(100).optional().nullable(),
});
