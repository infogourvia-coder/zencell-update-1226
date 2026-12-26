import fs from "node:fs";
import path from "node:path";
import {
  INTERNAL_ONLY_PRODUCT_FIELDS,
  PUBLIC_PRODUCT_DETAIL_SELECT,
  PUBLIC_PRODUCT_LIST_SELECT,
  normalizeComposition,
  planProductImport,
  type ExistingProductRecord,
} from "@/lib/catalogue";

const dataPath = path.resolve(process.cwd(), "data/products.json");
const rawProducts = JSON.parse(fs.readFileSync(dataPath, "utf8")) as any[];

function toExistingRow(data: Record<string, unknown>, id: string): ExistingProductRecord {
  return {
    id,
    code: (data.code as string) ?? null,
    sku: (data.sku as string) ?? null,
    slug: (data.slug as string) ?? null,
    name: String(data.name ?? ""),
    generic_name: (data.generic_name as string) ?? null,
    strength: (data.strength as string) ?? null,
    composition: (data.composition as string) ?? null,
    normalizedComposition: (data.normalizedComposition as string) ?? null,
    dosage_form: (data.dosage_form as string) ?? null,
    category_slug: (data.category_slug as string) ?? null,
    packaging: (data.packaging as string) ?? null,
    veterinary: Boolean(data.veterinary),
    exportOnly: Boolean(data.exportOnly),
    manufacturer: (data.manufacturer as string) ?? null,
    licenceRef: (data.licenceRef as string) ?? null,
    approvalDate: (data.approvalDate as Date) ?? null,
    status: (data.status as "DRAFT" | "ACTIVE" | "ARCHIVED") ?? "DRAFT",
    show_on_website: Boolean(data.show_on_website),
    draftReason: (data.draftReason as string) ?? null,
    duplicateOf: (data.duplicateOf as string[]) ?? [],
    featuredRank: (data.featuredRank as number) ?? null,
    image: (data.image as string) ?? null,
    brand_name: (data.brand_name as string) ?? null,
    pack_size: (data.pack_size as string) ?? null,
    seoTitle: (data.seoTitle as string) ?? null,
    seoDescription: (data.seoDescription as string) ?? null,
    remarks: (data.remarks as string) ?? null,
    manuallyEditedFields: [],
    deletedAt: null,
  };
}

describe("Phase 2: Approved catalogue data & repeatable import", () => {
  test("data/products.json has exact required counts and 0 duplicates", () => {
    const plan = planProductImport(rawProducts, []);
    expect(plan.total).toBe(289);
    expect(plan.created).toBe(289);
    expect(plan.updated).toBe(0);
    expect(plan.skipped).toBe(0);
    expect(plan.published).toBe(263);
    expect(plan.draft).toBe(26);

    expect(plan.byCategory).toEqual({
      tablets: 98,
      capsules: 20,
      "oral-liquids": 24,
      "external-preparations": 61,
      "medicated-soaps": 13,
      veterinary: 68,
      "veterinary-powder": 5,
    });

    const codes = new Set(rawProducts.map((p) => p.code));
    const slugs = new Set(rawProducts.map((p) => p.slug));
    expect(codes.size).toBe(289);
    expect(slugs.size).toBe(289);

    const dupReasons = rawProducts.filter((p) => p.draftReason === "duplicate_formulation");
    const verifyReasons = rawProducts.filter((p) => p.draftReason === "needs_verification");
    expect(dupReasons).toHaveLength(19);
    expect(verifyReasons).toHaveLength(7);

    // Every composition is copied verbatim
    plan.operations.forEach((op, idx) => {
      expect(op.action).toBe("create");
      if (op.action === "create") {
        expect(op.data.composition).toBe(rawProducts[idx].composition);
        expect(op.data.brand_name).toBeNull();
        expect(op.data.pack_size).toBeNull();
      }
    });
  });

  test("running import twice is 100% idempotent (0 created, 0 updated, 289 skipped)", () => {
    const firstPass = planProductImport(rawProducts, []);
    const simulatedDb = firstPass.operations.map((op, i) => {
      if (op.action !== "create") throw new Error("expected create");
      return toExistingRow(op.data, `uuid-${i}`);
    });

    const secondPass = planProductImport(rawProducts, simulatedDb);
    expect(secondPass.total).toBe(289);
    expect(secondPass.created).toBe(0);
    expect(secondPass.updated).toBe(0);
    expect(secondPass.skipped).toBe(289);
  });

  test("matches existing site record by normalized composition without duplicating", () => {
    const target = rawProducts[0];
    const existingRow: ExistingProductRecord = toExistingRow(
      {
        code: null,
        sku: "LEGACY-SKU-1",
        slug: "legacy-aceclofenac-tab",
        name: "Old Name",
        composition: target.composition.toUpperCase(),
        normalizedComposition: normalizeComposition(target.composition),
        status: "ACTIVE",
        show_on_website: true,
      },
      "existing-legacy-1"
    );

    const plan = planProductImport([target], [existingRow]);
    expect(plan.created).toBe(0);
    expect(plan.updated).toBe(1);
    const op = plan.operations[0];
    expect(op.action).toBe("update");
    if (op.action === "update") {
      expect(op.id).toBe("existing-legacy-1");
      expect(op.matchedBy).toBe("composition");
      expect(op.data.composition).toBe(target.composition);
      expect(op.data.sku).toBeUndefined(); // preserves custom CRM SKU
    }
  });

  test("never overwrites fields listed in manuallyEditedFields", () => {
    const target = rawProducts[0];
    const first = planProductImport([target], []).operations[0];
    if (first.action !== "create") throw new Error("expected create");

    const edited = toExistingRow(first.data, "edited-1");
    edited.name = "Admin Custom Product Name";
    edited.seoTitle = "Admin Custom SEO Title";
    edited.manuallyEditedFields = ["name", "seoTitle"];

    const second = planProductImport([target], [edited]);
    expect(second.created).toBe(0);
    expect(second.updated).toBe(0);
    expect(second.skipped).toBe(1);
  });

  test("never auto-publishes a draft row (from JSON or already draft in DB)", () => {
    const draftJson = rawProducts.find((p) => p.status === "draft")!;
    const pubJson = rawProducts.find((p) => p.status === "published")!;

    // Draft in JSON stays DRAFT/hidden
    const draftPlan = planProductImport([draftJson], []);
    const dOp = draftPlan.operations[0];
    expect(dOp.action).toBe("create");
    if (dOp.action === "create") {
      expect(dOp.data.status).toBe("DRAFT");
      expect(dOp.data.show_on_website).toBe(false);
    }

    // Already-DRAFT DB row is NOT auto-published even when JSON says published
    const firstPub = planProductImport([pubJson], []).operations[0];
    if (firstPub.action !== "create") throw new Error("expected create");
    const heldInDb = toExistingRow(firstPub.data, "held-1");
    heldInDb.status = "DRAFT";
    heldInDb.show_on_website = false;

    const reRun = planProductImport([pubJson], [heldInDb]);
    expect(reRun.updated).toBe(0);
    expect(reRun.skipped).toBe(1);
  });

  test("public product select allowlists strictly exclude internal-only fields", () => {
    const listKeys = Object.keys(PUBLIC_PRODUCT_LIST_SELECT);
    const detailKeys = Object.keys(PUBLIC_PRODUCT_DETAIL_SELECT);
    for (const forbidden of INTERNAL_ONLY_PRODUCT_FIELDS) {
      expect(listKeys).not.toContain(forbidden);
      expect(detailKeys).not.toContain(forbidden);
    }
  });
});
