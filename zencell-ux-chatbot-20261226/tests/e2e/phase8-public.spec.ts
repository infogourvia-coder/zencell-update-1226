import { test, expect } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

test.describe("Phase 8 public enquiry flows (mocked)", () => {
  test("PCD enquiry flow submits end-to-end", async ({ page }) => {
    await page.route("**/api/public/enquiries", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          refId: "ENQ-PCD-001",
          trackingUrl: "/en/track/test-token-pcd",
        }),
      });
    });

    await page.goto("/en/contact?type=PCD_FRANCHISE");
    await expect(
      page.getByRole("heading", { name: /PCD Pharma Franchise enquiry/i })
    ).toBeVisible();

    await page.getByLabel(/Full name/i).fill("Test PCD User");
    await page.getByLabel(/^Mobile/i).fill("9876543210");
    await page.getByLabel(/^State/i).fill("Maharashtra");
    await page.getByLabel(/District/i).fill("Pune");
    await page.getByRole("button", { name: /Submit enquiry/i }).click();

    await expect(page.getByRole("heading", { name: /Thank you/i })).toBeVisible();
    await expect(page.getByText("ENQ-PCD-001")).toBeVisible();
    await expect(page.getByRole("link", { name: /Track enquiry status/i })).toHaveAttribute(
      "href",
      "/en/track/test-token-pcd"
    );
  });

  test("third-party manufacturing enquiry flow submits", async ({ page }) => {
    await page.route("**/api/public/enquiries", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          refId: "ENQ-MFG-001",
          trackingUrl: "/en/track/test-token-mfg",
        }),
      });
    });

    await page.goto("/en/contact?type=BRAND_OWNER");
    await expect(
      page.getByRole("heading", { name: /Third-Party Manufacturing enquiry/i })
    ).toBeVisible();

    await page.getByLabel(/Full name/i).fill("Brand Owner");
    await page.getByLabel(/Company \/ Brand name/i).fill("Acme Pharma");
    await page.getByLabel(/^Mobile/i).fill("9876543211");
    await page.getByRole("button", { name: /Submit enquiry/i }).click();

    await expect(page.getByRole("heading", { name: /Thank you/i })).toBeVisible();
    await expect(page.getByText("ENQ-MFG-001")).toBeVisible();
    await expect(page.getByRole("link", { name: /Track enquiry status/i })).toHaveAttribute(
      "href",
      "/en/track/test-token-mfg"
    );
  });

  test("export enquiry flow submits", async ({ page }) => {
    await page.route("**/api/public/enquiries", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          refId: "ENQ-EXP-001",
          trackingUrl: "/en/track/test-token-exp",
        }),
      });
    });

    await page.goto("/en/contact?type=EXPORT");
    await expect(page.getByRole("heading", { name: /Export enquiry/i })).toBeVisible();

    await page.getByLabel(/Full name/i).fill("Export Buyer");
    await page.getByLabel(/^Company/i).fill("Global Imports");
    await page.getByLabel(/Mobile \/ WhatsApp/i).fill("+15551234567");
    await page.getByLabel(/^Email/i).fill("buyer@example.com");
    await page.getByLabel(/^Country/i).fill("Kenya");
    await page.getByRole("button", { name: /Submit enquiry/i }).click();

    await expect(page.getByRole("heading", { name: /Thank you/i })).toBeVisible();
    await expect(page.getByText("ENQ-EXP-001")).toBeVisible();
    await expect(page.getByRole("link", { name: /Track enquiry status/i })).toHaveAttribute(
      "href",
      "/en/track/test-token-exp"
    );
  });

  test("duplicate submission shows success (server-deduped, mocked)", async ({ page }) => {
    let calls = 0;
    await page.route("**/api/public/enquiries", async (route) => {
      calls += 1;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          refId: "ENQ-DUP-001",
          trackingUrl: "/en/track/test-token-dup",
          deduped: calls > 1,
        }),
      });
    });

    for (let i = 0; i < 2; i++) {
      await page.goto("/en/contact?type=PCD_FRANCHISE");
      await page.getByLabel(/Full name/i).fill("Dup User");
      await page.getByLabel(/^Mobile/i).fill("9999999999");
      await page.getByRole("button", { name: /Submit enquiry/i }).click();
      await expect(page.getByRole("heading", { name: /Thank you/i })).toBeVisible();
      await expect(page.getByText("ENQ-DUP-001")).toBeVisible();
    }
    expect(calls).toBe(2);
  });
});

test.describe("Phase 8 language switch", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("PCD page renders in English and Hindi locales", async ({ page }) => {
    await page.goto("/en/pcd-pharma-franchise");
    await expect(
      page.getByRole("heading", { name: /Build your pharma business/i })
    ).toBeVisible();

    await page.goto("/hi/pcd-pharma-franchise");
    await expect(page).toHaveURL(/\/hi\/pcd-pharma-franchise/);
    await expect(page.locator("html")).toHaveAttribute("lang", "hi");
    await expect(page.locator("h1").first()).toBeVisible();
  });
});

test.describe("Phase 8 mobile responsiveness (375px)", () => {
  test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 375, height: 812 } });

  test("home, contact, and PCD pages render without horizontal overflow", async ({ page }) => {
    for (const path of ["/en", "/en/contact?type=PCD_FRANCHISE", "/en/pcd-pharma-franchise"]) {
      await page.goto(path);
      await expect(page.locator("body")).toBeVisible();
      const hasOverflow = await page.evaluate(() => {
        const el = document.documentElement;
        return el.scrollWidth - el.clientWidth > 2;
      });
      expect(hasOverflow, `horizontal overflow on ${path}`).toBeFalsy();
    }

    await page.goto("/en/contact?type=PCD_FRANCHISE");
    await expect(page.getByLabel(/Full name/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Submit enquiry/i })).toBeVisible();
  });
});

test.describe("Phase 8 tracking page", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("invalid tracking token shows not-found", async ({ page }) => {
    test.skip(!process.env.DATABASE_URL, "requires database");
    const response = await page.goto("/en/track/invalid-token-does-not-exist-12345");
    // Next.js notFound() returns 404
    expect(response?.status()).toBe(404);
    await expect(page.getByText(/not found|404/i).first()).toBeVisible();
  });
});
