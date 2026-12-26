import { test, expect } from "@playwright/test";

test.describe("Phase 11 public & release smoke tests", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("GET /api/health returns 200 ok", async ({ request }) => {
    const res = await request.get("/api/health");
    expect(res.status()).toBe(200);
    const json = (await res.json()) as { status?: string };
    expect(json.status).toBe("ok");
  });

  test("public home, products, contact, and PWA manifest load cleanly", async ({ page, request }) => {
    for (const path of ["/", "/en/products", "/en/contact", "/en/pcd-pharma-franchise"]) {
      const res = await page.goto(path);
      expect(res?.status(), `${path} should load`).toBeLessThan(400);
    }

    const manifestRes = await request.get("/manifest.webmanifest");
    expect(manifestRes.status()).toBe(200);
    const manifest = (await manifestRes.json()) as { name?: string };
    expect(manifest.name).toContain("Zencell");
  });

  test("staff update link rejects invalid token without mutating data", async ({ page }) => {
    const res = await page.goto("/en/u/invalid-token-check");
    expect(res?.status()).toBeLessThan(500);
    await expect(page.getByText(/invalid|not found|expired|revoked/i).first()).toBeVisible();
  });

  test("enquiry submission endpoint rejects empty payload with 400", async ({ request }) => {
    const res = await request.post("/api/public/enquiries", { data: {} });
    expect([400, 422]).toContain(res.status());
  });
});

test.describe("Phase 11 authenticated CRM/CMS smoke tests", () => {
  test.skip(
    !process.env.TEST_USER_EMAIL || !process.env.TEST_USER_PASSWORD,
    "requires TEST_USER_EMAIL and TEST_USER_PASSWORD"
  );

  test("dashboard, orders, tracking, messages, and admin CMS load without errors", async ({ page }) => {
    for (const path of [
      "/en/dashboard",
      "/en/crm/orders",
      "/en/crm/tracking",
      "/en/crm/messages",
      "/en/crm/incoming-pos",
      "/en/admin/website/products",
      "/en/admin/website/pages",
      "/en/admin/settings",
    ]) {
      const res = await page.goto(path);
      expect(res?.status(), `${path} should load`).toBeLessThan(400);
      await expect(page.locator("body")).toBeVisible();
    }
  });
});
