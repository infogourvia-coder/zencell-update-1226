import { buildContextualWaUrl, getContextLabelFromRoute } from "@/lib/site-floating";

describe("Phase 6 redesign: Contextual floating WhatsApp & Quote helpers", () => {
  test("getContextLabelFromRoute extracts product names, approval category, and service pages", () => {
    expect(getContextLabelFromRoute("/products/paracetamol-650")).toBe("Paracetamol 650");
    expect(getContextLabelFromRoute("/hi/products/vitamin-d3")).toBe("Vitamin D3");
    expect(getContextLabelFromRoute("/approvals", "capsule")).toBe("Capsule Approval List");
    expect(getContextLabelFromRoute("/pcd-pharma-franchise")).toBe("PCD Pharma Franchise");
    expect(getContextLabelFromRoute("/en/export")).toBe("Export Enquiry");
    expect(getContextLabelFromRoute("/")).toBeNull();
  });

  test("buildContextualWaUrl builds wa.me URL with encoded English & Hindi contextual messages", () => {
    const enUrl = buildContextualWaUrl({
      phone: "+91 98765 43210",
      brandName: "ZenCell Healthcare",
      pathname: "/products/cefuroxime-500",
      locale: "en",
    });
    expect(enUrl).toMatch(/^https:\/\/wa\.me\/919876543210\?text=/);
    expect(decodeURIComponent(enUrl)).toContain("Cefuroxime 500");

    const hiUrl = buildContextualWaUrl({
      phone: "+91 98765 43210",
      brandName: "ZenCell Healthcare",
      pathname: "/hi/approvals",
      categoryParam: "tablet",
      locale: "hi",
    });
    expect(hiUrl).toMatch(/^https:\/\/wa\.me\/919876543210\?text=/);
    expect(decodeURIComponent(hiUrl)).toContain("Tablet Approval List");
  });
});
