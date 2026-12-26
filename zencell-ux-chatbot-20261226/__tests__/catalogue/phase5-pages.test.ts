import fs from "node:fs";
import path from "node:path";
import {
  CATALOGUE_CATEGORIES,
  MOCKUP_PAGE_CAPTION,
  extractPharmacopoeia,
  getMockupAlt,
  getProductImageSrc,
} from "@/lib/catalogue";

describe("Phase 5: Catalogue pages, captions & image wiring", () => {
  test("extractPharmacopoeia extracts explicit IP/BP/USP standards only", () => {
    expect(extractPharmacopoeia("Aceclofenac Tablets IP", "Aceclofenac IP 100mg")).toBe("IP");
    expect(extractPharmacopoeia("Ciprofloxacin BP", "Ciprofloxacin HCl B.P. 500mg")).toBe("BP");
    expect(extractPharmacopoeia("Multivitamin", "L-Lysine USP 25mg, Niacinamide IP 15mg")).toBe("IP / USP");
    expect(extractPharmacopoeia("Herbal Tonic", "Herbal extract Q.S.")).toBeNull();
  });

  test("mock-up alt text and page caption match exact plan wording", () => {
    expect(getMockupAlt("Paracetamol 650 mg Tablets")).toBe(
      "Paracetamol 650 mg Tablets packaging mock-up by Zencell Healthcare"
    );
    expect(MOCKUP_PAGE_CAPTION).toBe(
      "Illustrative packaging. We can deliver this formulation under your brand name. Final pack design and availability are confirmed at order."
    );
  });

  test("all 7 categories exist with non-empty intros", () => {
    expect(CATALOGUE_CATEGORIES.map((c) => c.slug)).toEqual([
      "tablets",
      "capsules",
      "oral-liquids",
      "external-preparations",
      "medicated-soaps",
      "veterinary",
      "veterinary-powder",
    ]);
    for (const c of CATALOGUE_CATEGORIES) {
      expect(c.intro.length).toBeGreaterThan(20);
    }
  });

  test("every product in data/products.json resolves to an existing public/products/*.webp file", () => {
    const items = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), "data/products.json"), "utf8")
    ) as any[];
    expect(items).toHaveLength(289);
    for (const item of items) {
      const src = getProductImageSrc(item);
      expect(src).toBe(`/products/${item.code.toLowerCase()}.webp`);
      const abs = path.join(process.cwd(), "public", src!.replace(/^\//, ""));
      expect(fs.existsSync(abs)).toBe(true);
    }
  });
});
