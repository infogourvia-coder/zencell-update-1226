import {
  DEFAULT_PUBLIC_PHONE,
  DEFAULT_PUBLIC_WHATSAPP,
  SITE_URL,
  buildTelHref,
  buildWhatsAppHref,
  canonicalUrl,
  normalizeWhatsAppDigits,
  publicLocalePath,
} from "@/lib/site-contact";
import { DEFAULT_FOOTER_LEGAL_LINKS } from "@/lib/cms-defaults";
import { buildContextualWaUrl } from "@/lib/site-floating";
import robots from "@/app/robots";

describe("Phase 1: Urgent fixes", () => {
  test("WhatsApp and tel helpers normalize 10-digit Indian numbers to +91 / 91", () => {
    expect(normalizeWhatsAppDigits("6395758048")).toBe("916395758048");
    expect(normalizeWhatsAppDigits("06395758048")).toBe("916395758048");
    expect(normalizeWhatsAppDigits("+91 63957 58048")).toBe("916395758048");
    expect(normalizeWhatsAppDigits("")).toBe(DEFAULT_PUBLIC_WHATSAPP);

    expect(buildWhatsAppHref("6395758048")).toBe("https://wa.me/916395758048");
    expect(buildWhatsAppHref("6395758048", "Hello")).toBe("https://wa.me/916395758048?text=Hello");

    expect(buildTelHref("6395758048")).toBe("tel:+916395758048");
    expect(buildTelHref("+91 63957 58048")).toBe("tel:+916395758048");
    expect(buildTelHref("")).toBe(`tel:${DEFAULT_PUBLIC_PHONE}`);
  });

  test("contextual floating WhatsApp URL also prepends 91 for 10-digit numbers", () => {
    const url = buildContextualWaUrl({
      phone: "6395758048",
      brandName: "Zencell Healthcare",
      pathname: "/en/pcd-pharma-franchise/bihar",
      locale: "en",
    });
    expect(url).toMatch(/^https:\/\/wa\.me\/916395758048\?text=/);
  });

  test("publicLocalePath and canonicalUrl enforce one URL form without /en prefix", () => {
    expect(publicLocalePath("/products", "en")).toBe("/products");
    expect(publicLocalePath("/en/products", "en")).toBe("/products");
    expect(publicLocalePath("/en", "en")).toBe("/");
    expect(publicLocalePath("/products", "hi")).toBe("/hi/products");
    expect(publicLocalePath("/", "hi")).toBe("/hi");

    expect(canonicalUrl("/", "en")).toBe(SITE_URL);
    expect(canonicalUrl("/en/pcd-pharma-franchise/bihar", "en")).toBe(
      `${SITE_URL}/pcd-pharma-franchise/bihar`
    );
    expect(canonicalUrl("/pcd-pharma-franchise/bihar", "hi")).toBe(
      `${SITE_URL}/hi/pcd-pharma-franchise/bihar`
    );
  });

  test("DEFAULT_FOOTER_LEGAL_LINKS does not expose Team Login / /login", () => {
    expect(DEFAULT_FOOTER_LEGAL_LINKS.some((l) => l.href === "/login")).toBe(false);
    expect(DEFAULT_FOOTER_LEGAL_LINKS.some((l) => /team\s+login/i.test(l.label_en))).toBe(false);
  });

  test("robots.ts uses zencellhealthcare.com and disallows /login and /*/login", () => {
    const r = robots();
    expect(r.sitemap).toBe(`${SITE_URL}/sitemap.xml`);
    expect(r.sitemap).not.toContain("zencellbiologics");
    const rule = Array.isArray(r.rules) ? r.rules[0] : r.rules;
    expect(rule.disallow).toContain("/login");
    expect(rule.disallow).toContain("/*/login");
    expect(rule.disallow).toContain("/admin");
    expect(rule.disallow).toContain("/*/admin");
  });
});
