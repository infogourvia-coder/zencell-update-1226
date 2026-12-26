jest.mock("server-only", () => ({}), { virtual: true });

const mockRevalidatePath = jest.fn();
jest.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
}));
jest.mock("@/lib/audit-log", () => ({ writeAuditLog: jest.fn() }));

const mockRequireRole = jest.fn();
jest.mock("@/lib/authz", () => ({
  requireRole: (...args: unknown[]) => mockRequireRole(...args),
  AuthenticationError: class AuthenticationError extends Error {},
  AuthorizationError: class AuthorizationError extends Error {},
}));

const mockUserFindUnique = jest.fn();
const mockPageUpdate = jest.fn();
const mockPageFindUnique = jest.fn();
const mockPageVersionCreate = jest.fn();

jest.mock("@/lib/prisma", () => ({
  prismadb: {
    users: { findUnique: (...args: unknown[]) => mockUserFindUnique(...args) },
    web_Pages: {
      update: (...args: unknown[]) => mockPageUpdate(...args),
      findUnique: (...args: unknown[]) => mockPageFindUnique(...args),
    },
    web_PageVersions: {
      create: (...args: unknown[]) => mockPageVersionCreate(...args),
    },
  },
}));

import {
  looksLikeHtml,
  sanitizeCmsHtml,
  sanitizeCmsUrl,
  sanitizeSectionContent,
} from "@/lib/cms/sanitize";
import { getPageBySlugForPreview, publishPage } from "@/actions/cms/pages";

describe("Phase 10: Complete CMS Security & Lifecycle", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("sanitizes dangerous HTML while preserving safe formatting tags", () => {
    const dirty =
      '<p>Hello <strong>World</strong></p><script>alert(1)</script><a href="javascript:alert(2)" onclick="evil()">Bad</a><a href="https://example.com" target="_blank">Good</a>';
    const clean = sanitizeCmsHtml(dirty);
    expect(clean).not.toContain("<script");
    expect(clean).not.toContain("javascript:");
    expect(clean).not.toContain("onclick");
    expect(clean).toContain("<strong>World</strong>");
    expect(clean).toContain('href="https://example.com"');
    expect(clean).toContain('rel="noopener noreferrer"');
  });

  test("validates CMS URLs and blocks unsafe schemes", () => {
    expect(sanitizeCmsUrl("javascript:alert(1)")).toBe("");
    expect(sanitizeCmsUrl("data:text/html,<script>alert(1)</script>")).toBe("");
    expect(sanitizeCmsUrl("//evil.com/x")).toBe("");
    expect(sanitizeCmsUrl("/products")).toBe("/products");
    expect(sanitizeCmsUrl("https://www.zencellhealthcare.com")).toBe("https://www.zencellhealthcare.com");
    expect(looksLikeHtml("<p>hi</p>")).toBe(true);
    expect(looksLikeHtml("plain text")).toBe(false);
  });

  test("recursively sanitizes nested CMS section JSON", () => {
    const sanitized = sanitizeSectionContent({
      title: "Hero",
      primaryCtaHref: "javascript:void(0)",
      secondaryCtaHref: "/contact",
      body: '<p>Safe</p><iframe src="https://evil.com"></iframe>',
      items: [{ url: "https://example.com/a", description: "<b>Item</b><script>x</script>" }],
    }) as any;

    expect(sanitized.primaryCtaHref).toBe("");
    expect(sanitized.secondaryCtaHref).toBe("/contact");
    expect(sanitized.body).toBe("<p>Safe</p>");
    expect(sanitized.items[0].description).toBe("<b>Item</b>");
  });

  test("blocks inactive editors from previewing draft pages", async () => {
    mockRequireRole.mockResolvedValue({ id: "ed-1", role: "manager" });
    mockUserFindUnique.mockResolvedValue({ active: false });
    const res = await getPageBySlugForPreview("about");
    expect(res).toBeNull();
    expect(mockPageFindUnique).not.toHaveBeenCalled();
  });

  test("publishes and unpublishes pages with immediate public + sitemap revalidation", async () => {
    mockRequireRole.mockResolvedValue({ id: "adm-1", role: "admin" });
    mockUserFindUnique.mockResolvedValue({ active: true });
    mockPageUpdate.mockResolvedValue({ id: "p-1", slug: "about", status: "PUBLISHED" });
    mockPageFindUnique.mockResolvedValue({ id: "p-1", slug: "about", sections: [] });

    const pub = await publishPage("p-1", true);
    expect(pub.data?.status).toBe("PUBLISHED");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/en/about", "page");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/hi/about", "page");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/sitemap.xml");

    mockRevalidatePath.mockClear();
    mockPageUpdate.mockResolvedValue({ id: "p-1", slug: "about", status: "DRAFT" });
    const unpub = await publishPage("p-1", false);
    expect(unpub.data?.status).toBe("DRAFT");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/en/about", "page");
    expect(mockRevalidatePath).toHaveBeenCalledWith("/sitemap.xml");
  });
});
