jest.mock("@/lib/prisma", () => ({
  prismadb: {
    users: {
      findUnique: jest.fn().mockResolvedValue({ active: true }),
    },
    web_Pages: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    web_PageSections: {
      deleteMany: jest.fn(),
      createMany: jest.fn(),
    },
    web_PageVersions: {
      create: jest.fn(),
    },
    web_SiteSettings: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
    },
  },
}));

jest.mock("@/lib/authz", () => ({
  requireRole: jest.fn(),
  AuthenticationError: class AuthenticationError extends Error {},
  AuthorizationError: class AuthorizationError extends Error {},
}));

jest.mock("@/lib/audit-log", () => ({
  writeAuditLog: jest.fn().mockResolvedValue(undefined),
}));

jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
}));

import { prismadb } from "@/lib/prisma";
import { requireRole } from "@/lib/authz";
import {
  DEFAULT_FOOTER_LEGAL_LINKS,
  DEFAULT_HEADER_MENU,
  INITIAL_CMS_SEED_PAGES,
  normalizeMenuItems,
} from "@/lib/cms-defaults";
import { seedInitialWebsitePages, upsertPage } from "@/actions/cms/pages";
import { upsertSiteSettings } from "@/actions/cms/site-settings";

const mockRequireRole = requireRole as jest.MockedFunction<typeof requireRole>;
const mockPages = prismadb.web_Pages as unknown as Record<string, jest.Mock>;
const mockSettings = prismadb.web_SiteSettings as unknown as Record<string, jest.Mock>;

describe("Phase 4: Full website editing in CMS", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (prismadb.users.findUnique as jest.Mock).mockResolvedValue({ active: true });
  });

  test("normalizeMenuItems falls back when empty or invalid and keeps valid EN/HI items", () => {
    expect(normalizeMenuItems(null, DEFAULT_HEADER_MENU)).toEqual(DEFAULT_HEADER_MENU);
    expect(normalizeMenuItems([], DEFAULT_FOOTER_LEGAL_LINKS)).toEqual(DEFAULT_FOOTER_LEGAL_LINKS);
    expect(
      normalizeMenuItems(
        [
          { href: "/about", label_en: "About Us", label_hi: "हमारे बारे में" },
          { href: "", label_en: "Broken" },
        ],
        DEFAULT_HEADER_MENU
      )
    ).toEqual([{ href: "/about", label_en: "About Us", label_hi: "हमारे बारे में" }]);
  });

  test("seedInitialWebsitePages is idempotent and creates missing pages as DRAFT", async () => {
    mockRequireRole.mockResolvedValue({ id: "admin-1", role: "admin" });
    mockPages.findUnique.mockImplementation(async ({ where }: any) =>
      where.slug === "home" ? { id: "existing-home" } : null
    );
    mockPages.create.mockResolvedValue({ id: "new-page" });

    const res = await seedInitialWebsitePages();
    expect(res).toEqual({ ok: true, created: INITIAL_CMS_SEED_PAGES.length - 1 });
    expect(mockPages.create).toHaveBeenCalledTimes(INITIAL_CMS_SEED_PAGES.length - 1);
    for (const call of mockPages.create.mock.calls) {
      expect(call[0].data.status).toBe("DRAFT");
      expect(call[0].data.title_hi).toBeTruthy();
    }
  });

  test("seedInitialWebsitePages rejects non-admin users", async () => {
    const { AuthorizationError } = await import("@/lib/authz");
    mockRequireRole.mockRejectedValue(new AuthorizationError("Forbidden"));
    const res = await seedInitialWebsitePages();
    expect(res).toEqual({ error: "Admin role required" });
  });

  test("upsertPage prevents manager from publishing directly and saves og_image", async () => {
    mockRequireRole.mockResolvedValue({ id: "mgr-1", role: "manager" });
    mockPages.create.mockImplementation(async ({ data }: any) => ({ id: "p-1", ...data }));

    const res = await upsertPage({
      slug: "about",
      title_en: "About",
      title_hi: "हमारे बारे में",
      og_image: "https://cdn.example.com/about-og.png",
      status: "PUBLISHED",
      sections: [
        { type: "hero", order: 0, enabled: true, content: { title: "About ZenCell" } },
      ],
    });

    expect(res.data).toBeDefined();
    expect(mockPages.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          slug: "about",
          status: "DRAFT",
          og_image: "https://cdn.example.com/about-og.png",
          title_hi: "हमारे बारे में",
        }),
      })
    );
  });

  test("upsertSiteSettings stores logo, header_menu, footer_links, business_hours, and default_og_image", async () => {
    mockRequireRole.mockResolvedValue({ id: "admin-1", role: "admin" });
    mockSettings.findUnique.mockResolvedValue(null);
    mockSettings.upsert.mockImplementation(async ({ create }: any) => ({ id: "s-1", ...create }));

    const res = await upsertSiteSettings({
      brand_name: "ZenCell Healthcare",
      logo_url: "https://cdn.example.com/logo.png",
      default_og_image: "https://cdn.example.com/og.png",
      topbar_tagline_en: "Trusted pharma partner",
      topbar_tagline_hi: "विश्वसनीय फार्मा भागीदार",
      business_hours_en: "Mon - Sat, 9:30 AM - 6:30 PM",
      business_hours_hi: "सोम - शनि, सुबह 9:30 - शाम 6:30",
      header_menu: [{ label_en: "Products", label_hi: "उत्पाद", href: "/products" }],
      footer_links: [{ label_en: "Privacy Policy", label_hi: "गोपनीयता नीति", href: "/privacy-policy" }],
    });

    expect(res.data).toBeDefined();
    expect(mockSettings.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: expect.objectContaining({
          logo_url: "https://cdn.example.com/logo.png",
          default_og_image: "https://cdn.example.com/og.png",
          topbar_tagline_hi: "विश्वसनीय फार्मा भागीदार",
          business_hours_hi: "सोम - शनि, सुबह 9:30 - शाम 6:30",
          header_menu: [{ label_en: "Products", label_hi: "उत्पाद", href: "/products" }],
          footer_links: [{ label_en: "Privacy Policy", label_hi: "गोपनीयता नीति", href: "/privacy-policy" }],
        }),
      })
    );
  });
});
