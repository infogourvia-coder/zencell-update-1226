const mockRequireRole = jest.fn();
const mockParseSpreadsheetFile = jest.fn();
const mockCategoriesFindMany = jest.fn();
const mockCategoriesCreate = jest.fn();
const mockCurrencyFindMany = jest.fn();
const mockProductsFindMany = jest.fn();
const mockProductsCreateMany = jest.fn();
const mockProductsUpdate = jest.fn();
const mockRevalidatePath = jest.fn();

jest.mock("@/lib/authz", () => ({
  requireRole: (...args: any[]) => mockRequireRole(...args),
  AuthenticationError: class AuthenticationError extends Error {},
  AuthorizationError: class AuthorizationError extends Error {},
}));

jest.mock("@/lib/spreadsheet/parse", () => ({
  parseSpreadsheetFile: (...args: any[]) => mockParseSpreadsheetFile(...args),
}));

jest.mock("@/lib/prisma", () => ({
  prismadb: {
    crm_ProductCategories: {
      findMany: (...args: any[]) => mockCategoriesFindMany(...args),
      create: (...args: any[]) => mockCategoriesCreate(...args),
    },
    currency: {
      findMany: (...args: any[]) => mockCurrencyFindMany(...args),
    },
    crm_Products: {
      findMany: (...args: any[]) => mockProductsFindMany(...args),
      createMany: (...args: any[]) => mockProductsCreateMany(...args),
      update: (...args: any[]) => mockProductsUpdate(...args),
    },
  },
}));

jest.mock("@/lib/audit-log", () => ({
  writeAuditLog: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("next/cache", () => ({
  revalidatePath: (...args: any[]) => mockRevalidatePath(...args),
}));

import { importProducts } from "@/actions/crm/products/import-products";
import { makeUniqueSlug, parseShowOnWebsite } from "@/lib/product-import";

describe("Phase 3: product Excel import helpers", () => {
  test("makeUniqueSlug deduplicates colliding slugs", () => {
    const used = new Set<string>(["paracetamol-650"]);
    expect(makeUniqueSlug("Paracetamol 650", used)).toBe("paracetamol-650-2");
    expect(makeUniqueSlug("Paracetamol 650", used)).toBe("paracetamol-650-3");
  });

  test("parseShowOnWebsite only publishes affirmative values", () => {
    expect(parseShowOnWebsite("yes")).toBe(true);
    expect(parseShowOnWebsite("TRUE")).toBe(true);
    expect(parseShowOnWebsite("1")).toBe(true);
    expect(parseShowOnWebsite("no")).toBe(false);
    expect(parseShowOnWebsite("")).toBe(false);
  });
});

describe("Phase 3: importProducts (.xlsx, preview, upsert, cache)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRequireRole.mockResolvedValue({ id: "u-admin", role: "admin" });
    mockCategoriesFindMany.mockResolvedValue([{ id: "cat-1", name: "Tablets" }]);
    mockCurrencyFindMany.mockResolvedValue([{ code: "INR" }]);
    mockProductsFindMany.mockResolvedValue([]);
    mockProductsCreateMany.mockResolvedValue({ count: 1 });
    mockProductsUpdate.mockResolvedValue({ id: "p1" });
    mockCategoriesCreate.mockResolvedValue({ id: "cat-new", name: "Syrups" });
  });

  test("imports 500 rows with unique slugs and clears public cache", async () => {
    const rows = Array.from({ length: 500 }, (_, i) => ({
      sku: `SKU-${i + 1}`,
      name: "Common Product",
      type: "PRODUCT",
      unit_price: "10",
      currency: "INR",
      category: "Tablets",
      show_on_website: i < 2 ? "yes" : "no",
    }));
    mockParseSpreadsheetFile.mockResolvedValue(rows);

    const fd = new FormData();
    fd.set("file", new File(["x"], "500.xlsx"));
    const res = await importProducts(fd);

    expect(res.imported).toBe(500);
    expect(res.skipped).toBe(0);
    const createdRows = mockProductsCreateMany.mock.calls[0][0].data;
    expect(new Set(createdRows.map((r: any) => r.slug)).size).toBe(500);
    expect(createdRows[0].show_on_website).toBe(true);
    expect(createdRows[0].status).toBe("ACTIVE");
    expect(createdRows[2].show_on_website).toBe(false);
    expect(createdRows[2].status).toBe("DRAFT");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/[locale]/(site)/products", "page");
  });

  test("update mode preserves blank cells and auto-creates missing category", async () => {
    mockProductsFindMany.mockResolvedValue([{ id: "p-existing", sku: "ZC-1", slug: "zc-1" }]);
    mockParseSpreadsheetFile.mockResolvedValue([
      {
        sku: "ZC-1",
        name: "Updated Name",
        category: "Syrups",
        description: "", // blank must NOT overwrite existing
      },
    ]);

    const fd = new FormData();
    fd.set("file", new File(["x"], "upd.xlsx"));
    fd.set("duplicateMode", "update");
    fd.set("autoCreateCategories", "true");
    const res = await importProducts(fd);

    expect(res.updated).toBe(1);
    expect(mockCategoriesCreate).toHaveBeenCalledWith({
      data: { name: "Syrups", isActive: true, createdBy: "u-admin" },
      select: { id: true, name: true },
    });
    const patch = mockProductsUpdate.mock.calls[0][0].data;
    expect(patch.name).toBe("Updated Name");
    expect(patch.description).toBeUndefined();
    expect(patch.categoryId).toBe("cat-new");
  });

  test("previewOnly reports row and column errors without writing to DB", async () => {
    mockParseSpreadsheetFile.mockResolvedValue([
      {
        sku: "ZC-BAD",
        name: "Bad Row",
        type: "PRODUCT",
        unit_price: "-5",
        currency: "INR",
      },
    ]);

    const fd = new FormData();
    fd.set("file", new File(["x"], "bad.xlsx"));
    fd.set("previewOnly", "true");
    const res = await importProducts(fd);

    expect(res.imported).toBe(0);
    expect(res.skipped).toBe(1);
    expect(res.issues[0]).toMatchObject({ row: 2, column: "unit_price" });
    expect(mockProductsCreateMany).not.toHaveBeenCalled();
  });
});
