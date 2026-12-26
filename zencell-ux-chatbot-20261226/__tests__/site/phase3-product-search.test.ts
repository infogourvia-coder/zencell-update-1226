import {
  extractUniqueDosageForms,
  filterPublishedProducts,
  formatQuoteListSummary,
  normalizeQuoteItems,
} from "@/lib/quote-list";

const sampleProducts = [
  {
    id: "1",
    code: "ZC-TAB-001",
    name: "Paracetamol Tablets",
    composition: "Paracetamol IP 500 mg",
    dosage_form: "Tablet",
    category_slug: "tablets",
    strength: "500 mg",
  },
  {
    id: "2",
    code: "ZC-LIQ-001",
    name: "Cefixime Oral Suspension",
    composition: "Cefixime Trihydrate IP eq. to Anhydrous Cefixime 50 mg",
    dosage_form: "Oral Suspension",
    category_slug: "oral-liquids",
    strength: "50 mg/5 ml",
  },
  {
    id: "3",
    code: "ZC-SOP-001",
    name: "Ketoconazole Medicated Soap",
    composition: "Ketoconazole IP 2% w/w",
    dosage_form: "Soap",
    category_slug: "medicated-soaps",
    strength: "2% w/w",
  },
];

describe("Phase 3 — Product search & quote list", () => {
  test("searches by name and composition case-insensitively", () => {
    expect(filterPublishedProducts(sampleProducts, { q: "paracetamol" })).toHaveLength(1);
    expect(filterPublishedProducts(sampleProducts, { q: "trihydrate" })).toHaveLength(1);
    expect(filterPublishedProducts(sampleProducts, { q: "ketoconazole" })[0].id).toBe("3");
  });

  test("filters by category and dosage form", () => {
    expect(
      filterPublishedProducts(sampleProducts, { category: "oral-liquids" }).map((p) => p.id)
    ).toEqual(["2"]);
    expect(
      filterPublishedProducts(sampleProducts, { dosageForm: "soap" }).map((p) => p.id)
    ).toEqual(["3"]);
    expect(
      filterPublishedProducts(sampleProducts, { category: "tablets", dosageForm: "soap" })
    ).toEqual([]);
  });

  test("extracts sorted unique dosage forms", () => {
    expect(extractUniqueDosageForms(sampleProducts)).toEqual([
      "Oral Suspension",
      "Soap",
      "Tablet",
    ]);
  });

  test("normalizes quote list deduplicating and stripping unexpected admin fields", () => {
    const normalized = normalizeQuoteItems([
      { id: "1", name: "Paracetamol", code: "ZC-TAB-001", remarks: "SECRET", draftReason: "DUP" },
      { id: "1", name: "Paracetamol duplicate" },
      { id: "", name: "Invalid" },
    ]);
    expect(normalized).toHaveLength(1);
    expect(normalized[0]).toEqual({
      id: "1",
      name: "Paracetamol",
      code: "ZC-TAB-001",
      strength: null,
      dosageForm: null,
      categorySlug: null,
    });
  });

  test("formats quote summary cleanly for enquiry and WhatsApp", () => {
    const summary = formatQuoteListSummary([
      { id: "1", code: "ZC-TAB-001", name: "Paracetamol Tablets", strength: "500 mg", dosageForm: "Tablet" },
      { id: "3", code: "ZC-SOP-001", name: "Ketoconazole Medicated Soap" },
    ]);
    expect(summary).toContain("2 selected products");
    expect(summary).toContain("[ZC-TAB-001]");
    expect(summary).toContain("Ketoconazole Medicated Soap");
  });
});
