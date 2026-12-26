import { test, expect } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

test.describe("Phase 8 public/security acceptance", () => {
  test("PCD enquiry flow submits end-to-end (mocked)", async ({ page }) => {
    await page.route("**/api/public/enquiries", async (route) => {
      const body = route.request().postDataJSON() as Record<string, unknown>;
      expect(body.type).toBe("PCD_FRANCHISE");
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          refId: "ENQ-SEC-PCD-001",
          trackingUrl: "/en/track/sec-token-pcd",
        }),
      });
    });

    await page.goto("/en/contact?type=PCD_FRANCHISE");
    await expect(
      page.getByRole("heading", { name: /PCD Pharma Franchise enquiry/i })
    ).toBeVisible();
    await page.getByLabel(/Full name/i).fill("Security Test User");
    await page.getByLabel(/^Mobile/i).fill("9876543210");
    await page.getByLabel(/^State/i).fill("Maharashtra");
    await page.getByLabel(/District/i).fill("Pune");
    await page.getByRole("button", { name: /Submit enquiry/i }).click();

    await expect(page.getByRole("heading", { name: /Thank you/i })).toBeVisible();
    await expect(page.getByText("ENQ-SEC-PCD-001")).toBeVisible();
    await expect(page.getByRole("link", { name: /Track enquiry status/i })).toHaveAttribute(
      "href",
      "/en/track/sec-token-pcd"
    );
  });

  test("third-party manufacturing enquiry flow submits (mocked)", async ({ page }) => {
    await page.route("**/api/public/enquiries", async (route) => {
      const body = route.request().postDataJSON() as Record<string, unknown>;
      expect(body.type).toBe("BRAND_OWNER");
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          refId: "ENQ-SEC-MFG-001",
          trackingUrl: "/en/track/sec-token-mfg",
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
    await expect(page.getByText("ENQ-SEC-MFG-001")).toBeVisible();
    await expect(page.getByRole("link", { name: /Track enquiry status/i })).toBeVisible();
  });

  test("export enquiry flow submits (mocked)", async ({ page }) => {
    await page.route("**/api/public/enquiries", async (route) => {
      const body = route.request().postDataJSON() as Record<string, unknown>;
      expect(body.type).toBe("EXPORT");
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          refId: "ENQ-SEC-EXP-001",
          trackingUrl: "/en/track/sec-token-exp",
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
    await expect(page.getByText("ENQ-SEC-EXP-001")).toBeVisible();
    await expect(page.getByRole("link", { name: /Track enquiry status/i })).toBeVisible();
  });

  test("duplicate enquiry submission still returns success", async ({ page }) => {
    let calls = 0;
    await page.route("**/api/public/enquiries", async (route) => {
      calls += 1;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: true,
          refId: "ENQ-SEC-DUP-001",
          trackingUrl: "/en/track/sec-token-dup",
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
      await expect(page.getByText("ENQ-SEC-DUP-001")).toBeVisible();
    }
    expect(calls).toBe(2);
  });

  test("public enquiry upload rejects invalid file type", async ({ request }) => {
    const bad = await request.post("/api/public/enquiries/upload", {
      multipart: {
        file: {
          name: "bad.txt",
          mimeType: "text/plain",
          buffer: Buffer.from("hello"),
        },
      },
    });
    expect([400, 415]).toContain(bad.status());
  });

  test("public enquiry upload rejects oversized payload", async ({ request }) => {
    // 6MB payload - over typical 5MB limit; server should reject by size or type guard
    const big = Buffer.alloc(6 * 1024 * 1024, 0x41);
    const res = await request.post("/api/public/enquiries/upload", {
      multipart: {
        file: {
          name: "big.pdf",
          mimeType: "application/pdf",
          buffer: big,
        },
      },
    });
    expect([400, 413, 415]).toContain(res.status());
  });
});
