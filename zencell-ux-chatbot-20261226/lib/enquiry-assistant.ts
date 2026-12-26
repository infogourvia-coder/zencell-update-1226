export type AssistantPath = "manufacturing" | "franchise";

export type ManufacturingDraft = {
  dosageForms: string[];
  quantityRange: string;
  brandReady: string;
};

export type FranchiseDraft = {
  state: string;
  district: string;
  drugLicenceStatus: string;
  productSegment: string;
};

export const DOSAGE_FORM_OPTIONS = [
  "Tablets",
  "Capsules",
  "Oral Liquids",
  "External Preparations",
  "Medicated Soaps",
  "Veterinary",
  "Veterinary Powder",
] as const;

export const QUANTITY_RANGE_OPTIONS = [
  "Under 5,000 units",
  "5,000 – 25,000 units",
  "25,000 – 1,00,000 units",
  "1,00,000+ units / Discuss",
] as const;

export const BRAND_READY_OPTIONS = [
  "Yes, brand name is ready",
  "Still finalizing brand name",
] as const;

export const DRUG_LICENCE_OPTIONS = [
  "Yes, Wholesale Drug Licence ready",
  "Applied / In process",
  "Not yet",
] as const;

export const PRODUCT_SEGMENT_OPTIONS = [
  "Human Pharmaceutical",
  "Veterinary",
  "Both Human & Veterinary",
  "Derma / Medicated Soaps",
] as const;

/**
 * Generates a plain, editable summary text from rule-based assistant answers.
 * Contains zero invented prices, stock, or territory availability claims.
 */
export function buildAssistantSummary(
  path: AssistantPath,
  mfg: ManufacturingDraft,
  franchise: FranchiseDraft
): string {
  if (path === "manufacturing") {
    const lines = ["Enquiry type: Third-Party Manufacturing"];
    lines.push(
      `Dosage forms: ${mfg.dosageForms.length > 0 ? mfg.dosageForms.join(", ") : "To be discussed"}`
    );
    lines.push(`Quantity range: ${mfg.quantityRange || "To be discussed"}`);
    lines.push(`Brand name status: ${mfg.brandReady || "To be discussed"}`);
    return lines.join("\n");
  }

  const lines = ["Enquiry type: PCD Pharma Franchise"];
  lines.push(`State: ${franchise.state || "Not specified"}`);
  lines.push(`District: ${franchise.district || "Not specified"}`);
  lines.push(`Drug licence status: ${franchise.drugLicenceStatus || "To be discussed"}`);
  lines.push(`Product segment: ${franchise.productSegment || "To be discussed"}`);
  return lines.join("\n");
}
