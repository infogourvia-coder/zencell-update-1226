import { buildAssistantSummary } from "@/lib/enquiry-assistant";

describe("Phase 2 — Rule-based Enquiry Assistant summary", () => {
  test("builds manufacturing summary with selected options", () => {
    const text = buildAssistantSummary(
      "manufacturing",
      {
        dosageForms: ["Tablets", "Medicated Soaps"],
        quantityRange: "5,000 – 25,000 units",
        brandReady: "Yes, brand name is ready",
      },
      { state: "", district: "", drugLicenceStatus: "", productSegment: "" }
    );
    expect(text).toContain("Third-Party Manufacturing");
    expect(text).toContain("Tablets, Medicated Soaps");
    expect(text).toContain("5,000 – 25,000 units");
    expect(text).toContain("Yes, brand name is ready");
  });

  test("handles empty manufacturing answers cleanly without invented claims", () => {
    const text = buildAssistantSummary(
      "manufacturing",
      { dosageForms: [], quantityRange: "", brandReady: "" },
      { state: "", district: "", drugLicenceStatus: "", productSegment: "" }
    );
    expect(text).toContain("To be discussed");
    expect(text).not.toMatch(/₹|price|guaranteed|available/i);
  });

  test("builds franchise summary with state, district, licence status, and segment", () => {
    const text = buildAssistantSummary(
      "franchise",
      { dosageForms: [], quantityRange: "", brandReady: "" },
      {
        state: "Uttarakhand",
        district: "Haridwar",
        drugLicenceStatus: "Yes, Wholesale Drug Licence ready",
        productSegment: "Both Human & Veterinary",
      }
    );
    expect(text).toContain("PCD Pharma Franchise");
    expect(text).toContain("State: Uttarakhand");
    expect(text).toContain("District: Haridwar");
    expect(text).toContain("Yes, Wholesale Drug Licence ready");
    expect(text).toContain("Both Human & Veterinary");
  });
});
