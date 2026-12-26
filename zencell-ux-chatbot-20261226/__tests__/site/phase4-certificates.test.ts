import {
  enforceCertificateRules,
  getPublicConfirmedCompanyDetails,
  normalizeConfirmedFields,
} from "@/lib/trust-settings";

describe("Phase 4 — Certificates and plant gallery visibility rules", () => {
  test("locks WHO entries to applied status regardless of input", () => {
    const who = enforceCertificateRules({
      id: "c1",
      title: "WHO-GMP",
      status: "certified",
      published: true,
    });
    expect(who.status).toBe("applied");

    const whoIssuer = enforceCertificateRules({
      id: "c2",
      title: "GMP Certificate",
      issuer: "WHO",
      status: "certified",
      published: true,
    });
    expect(whoIssuer.status).toBe("applied");
  });

  test("excludes unpublished certificates and hidden photos from public output", () => {
    const details = getPublicConfirmedCompanyDetails({
      brand_name: "Zencell Healthcare",
      confirmed_fields: {
        gallery: [
          { url: "https://cdn.example.com/visible.webp", alt: "Visible", hidden: false },
          { url: "https://cdn.example.com/hidden.webp", alt: "Hidden", hidden: true },
        ],
        certificates: [
          {
            id: "pub",
            title: "Form-25 Drug Licence",
            number: "3/UA/2025",
            status: "certified",
            published: true,
          },
          {
            id: "draft",
            title: "Internal Draft Cert",
            status: "certified",
            published: false,
          },
          {
            id: "who",
            title: "WHO-GMP",
            status: "certified",
            published: true,
          },
        ],
      },
    });
    expect(details.gallery).toHaveLength(1);
    expect(details.gallery[0].alt).toBe("Visible");
    expect(details.certificates.map((c) => c.id)).toEqual(["pub", "who"]);
    expect(details.certificates[1].status).toBe("applied");
  });

  test("never defaults certificate published flag to true and drops unsafe URLs", () => {
    const normalized = normalizeConfirmedFields({
      certificates: [
        {
          id: "u1",
          title: "ISO 9001:2015",
          fileUrl: "javascript:alert(1)",
          markUrl: "//evil.example/logo.png",
        },
      ],
    });
    expect(normalized.certificates).toHaveLength(1);
    expect(normalized.certificates[0].published).toBe(false);
    expect(normalized.certificates[0].fileUrl).toBeUndefined();
    expect(normalized.certificates[0].markUrl).toBeUndefined();
  });
});
