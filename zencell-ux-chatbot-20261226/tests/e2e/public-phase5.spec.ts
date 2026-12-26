import { test, expect } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

test.describe("Public Phase 5 pages", () => {
  test("home page renders key sections and CTA links", async ({ page }) => {
    await page.goto("/en");

    await expect(page.getByRole("heading", { name: /Quality healthcare products/i })).toBeVisible();
    await expect(page.getByText(/PCD Pharma Franchise/i).first()).toBeVisible();
    await expect(page.getByText(/Zencell/i).first()).toBeVisible();

    await expect(page.getByRole("link", { name: /Enquire Now/i })).toHaveAttribute("href", /\/en\/contact/);
    await expect(page.getByRole("link", { name: /View Products/i })).toHaveAttribute("href", /\/en\/products/);

    await expect(page.getByRole("heading", { name: /Quick enquiry/i })).toBeVisible();
    await expect(page.getByLabel(/Full name/i)).toBeVisible();
    await expect(page.getByLabel(/Mobile/i)).toBeVisible();
  });

  test("PCD page renders and territory check works with mocked API", async ({ page }) => {
    await page.route("**/api/public/territories/check", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          status: "OPEN",
          message: "Open",
          available: true,
          state: "Maharashtra",
          district: "Pune",
        }),
      });
    });

    await page.goto("/en/pcd-pharma-franchise");

    await expect(page.getByRole("heading", { name: /Build your pharma business/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Check territory availability/i })).toBeVisible();

    await page.getByPlaceholder("State").fill("Maharashtra");
    await page.getByPlaceholder("District").fill("Pune");
    await page.getByRole("button", { name: /Check availability/i }).click();

    await expect(page.getByText(/Open for discussion|Open/i).first()).toBeVisible();
  });

  test("PCD state page renders state heading and enquiry form", async ({ page }) => {
    await page.goto("/en/pcd-pharma-franchise/andhra-pradesh");

    await expect(
      page.getByRole("heading", { name: /PCD Pharma Franchise in Andhra Pradesh/i })
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: /Enquire for Andhra Pradesh/i })).toBeVisible();
    await expect(page.getByLabel(/Full name/i)).toBeVisible();
    await expect(page.getByLabel(/Mobile/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Request franchise details/i })).toBeVisible();
  });

  test("third-party manufacturing page renders enquiry form", async ({ page }) => {
    await page.goto("/en/third-party-manufacturing");

    await expect(
      page.getByRole("heading", { name: /Contract manufacturing support/i })
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: /Manufacturing enquiry/i })).toBeVisible();
    await expect(page.getByLabel(/Company \/ Brand name/i)).toBeVisible();
    await expect(page.getByLabel(/Expected monthly quantity/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Submit manufacturing enquiry/i })).toBeVisible();
  });

  test("export page renders enquiry form", async ({ page }) => {
    await page.goto("/en/export");

    await expect(
      page.getByRole("heading", { name: /Pharmaceutical export support/i })
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: /Export enquiry/i })).toBeVisible();
    await expect(page.getByLabel(/Country/i)).toBeVisible();
    await expect(page.getByLabel(/Preferred Incoterms/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Submit export enquiry/i })).toBeVisible();
  });

  test("contact page renders and type switch works", async ({ page }) => {
    await page.goto("/en/contact");

    await expect(page.getByRole("heading", { name: /Get in touch/i })).toBeVisible();
    await expect(page.getByRole("link", { name: "PCD Pharma Franchise" }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Third-Party Manufacturing" }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Export" }).first()).toBeVisible();

    await page.goto("/en/contact?type=EXPORT&product=TestProduct");
    await expect(page.getByRole("heading", { name: /Export enquiry/i })).toBeVisible();
    await expect(page.getByText("TestProduct")).toBeVisible();
    await expect(page.getByLabel(/Country/i)).toBeVisible();
  });

  test("enquiry form submission success path shows reference and tracking link", async ({ page }) => {
    await page.route("**/api/public/enquiries", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          refId: "ENQ-TEST-001",
          trackingUrl: "/en/track/test-token",
        }),
      });
    });

    await page.goto("/en/contact?type=PCD_FRANCHISE");

    await expect(page.getByRole("heading", { name: /PCD Pharma Franchise enquiry/i })).toBeVisible();

    await page.getByLabel(/Full name/i).fill("Test User");
    await page.getByLabel(/Mobile/i).fill("9876543210");
    await page.getByLabel(/^Email/i).fill("test@example.com");
    await page.getByLabel(/^State/i).fill("Maharashtra");
    await page.getByLabel(/District/i).fill("Pune");

    await page.getByRole("button", { name: /Submit enquiry/i }).click();

    await expect(page.getByRole("heading", { name: /Thank you/i })).toBeVisible();
    await expect(page.getByText("ENQ-TEST-001")).toBeVisible();
    await expect(page.getByRole("link", { name: /Track enquiry status/i })).toHaveAttribute(
      "href",
      "/en/track/test-token"
    );
  });

  test("products page renders heading and search input", async ({ page }) => {
    await page.goto("/en/products");

    await expect(page.getByRole("heading", { name: /^Products$/i })).toBeVisible();
    await expect(page.getByPlaceholder(/Search product/i)).toBeVisible();
  });

  test("blog page renders heading", async ({ page }) => {
    await page.goto("/en/blog");

    await expect(page.getByRole("heading", { name: /Updates & insights|Blog/i })).toBeVisible();
  });

  test("landing page renders enquiry form", async ({ page }) => {
    await page.goto("/en/lp/pcd-pharma-franchise");

    await expect(page.getByRole("heading", { name: /Start your PCD franchise enquiry/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Get franchise details/i })).toBeVisible();
    await expect(page.getByLabel(/Full name/i)).toBeVisible();
    await expect(page.getByLabel(/Mobile/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Request details/i })).toBeVisible();
  });
});
