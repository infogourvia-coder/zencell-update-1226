import fs from "node:fs";
import path from "node:path";
import {
  SUGGESTED_DRUG_LICENCES,
  SUGGESTED_PLANT_ADDRESS,
  getPublicConfirmedCompanyDetails,
  normalizeConfirmedFields,
  resolveTrackingIds,
} from "@/lib/trust-settings";
import { trackEvent } from "@/lib/track-event";

describe("Phase 7 — Trust settings and confirmed-field gating", () => {
  test("never defaults any confirmation flag to true", () => {
    const empty = normalizeConfirmedFields(null);
    expect(empty.address).toBe(false);
    expect(empty.drug_license_no).toBe(false);
    expect(empty.gstin).toBe(false);
    expect(empty.fssai_no).toBe(false);
    expect(empty.email).toBe(false);
    expect(empty.gallery).toEqual([]);
  });

  test("filters unsafe gallery URLs and keeps safe URLs", () => {
    const res = normalizeConfirmedFields({
      gallery: [
        { url: "javascript:alert(1)", alt: "bad" },
        { url: "//evil.example/x.png", alt: "bad2" },
        { url: "https://cdn.example.com/plant.webp", alt: "Plant Exterior" },
        { url: "/uploads/team.webp", alt: "" },
      ],
    });
    expect(res.gallery).toEqual([
      { url: "https://cdn.example.com/plant.webp", alt: "Plant Exterior" },
      { url: "/uploads/team.webp", alt: "Zencell Healthcare facility" },
    ]);
  });

  test("hides unconfirmed fields even when values exist", () => {
    const details = getPublicConfirmedCompanyDetails({
      brand_name: "Zencell Healthcare",
      address: SUGGESTED_PLANT_ADDRESS,
      drug_license_no: SUGGESTED_DRUG_LICENCES,
      gstin: "05ABCDE1234F1Z5",
      email: "info@zencellhealthcare.com",
      confirmed_fields: {
        address: true,
        drug_license_no: false,
        gstin: false,
        email: true,
      },
    });
    expect(details.brandName).toBe("Zencell Healthcare");
    expect(details.address).toBe(SUGGESTED_PLANT_ADDRESS);
    expect(details.email).toBe("info@zencellhealthcare.com");
    expect(details.drugLicenseNo).toBeNull();
    expect(details.gstin).toBeNull();
  });

  test("prefers environment variables for analytics tracking IDs", () => {
    const ids = resolveTrackingIds(
      {
        gtm_id: "GTM-CMS",
        ga4_id: "G-CMS",
        google_ads_id: "AW-CMS",
        meta_pixel_id: "111",
      },
      {
        NEXT_PUBLIC_GTM_ID: "GTM-ENV",
        NEXT_PUBLIC_GA4_ID: "",
        NEXT_PUBLIC_GOOGLE_ADS_ID: undefined,
        NEXT_PUBLIC_META_PIXEL_ID: "999",
      }
    );
    expect(ids).toEqual({
      gtmId: "GTM-ENV",
      ga4Id: "G-CMS",
      googleAdsId: "AW-CMS",
      metaPixelId: "999",
    });
  });

  test("trackEvent supports required Phase 7 event names when consent is granted", () => {
    const originalWindow = (globalThis as any).window;
    const originalStorage = (globalThis as any).localStorage;
    const dataLayer: Record<string, unknown>[] = [];
    const fbq = jest.fn();

    (globalThis as any).window = { dataLayer, fbq };
    (globalThis as any).localStorage = { getItem: () => "granted" };

    try {
      trackEvent("whatsapp_click", { location: "test" });
      trackEvent("call_click", { location: "test" });
      trackEvent("quote_click", { location: "test" });
      trackEvent("form_submit", { enquiry_type: "PCD_FRANCHISE" });

      expect(dataLayer.map((e) => e.event)).toEqual([
        "whatsapp_click",
        "call_click",
        "quote_click",
        "form_submit",
        "generate_lead",
      ]);
      expect(fbq).toHaveBeenCalledWith("track", "Lead", { content_name: "PCD_FRANCHISE" });
    } finally {
      (globalThis as any).window = originalWindow;
      (globalThis as any).localStorage = originalStorage;
    }
  });

  test("catalogue PDF route only exposes published products via public allowlist", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "app/api/public/catalogue-pdf/route.tsx"),
      "utf8"
    );
    expect(src).toContain("PUBLIC_PRODUCT_LIST_SELECT");
    expect(src).toContain("deletedAt: null");
    expect(src).toContain('status: "ACTIVE"');
    expect(src).toContain("show_on_website: true");
    expect(src).not.toContain("remarks");
    expect(src).not.toContain("draftReason");
    expect(src).not.toContain("duplicateOf");
    expect(src).not.toContain("unit_price");
  });
});
