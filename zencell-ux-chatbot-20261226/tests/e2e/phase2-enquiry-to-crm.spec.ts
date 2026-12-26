import { test, expect } from "@playwright/test";

/**
 * End-to-end Phase 2 test (NO mocks):
 * Public website submission -> tracking link opens -> record appears in CRM Enquiries.
 *
 * Requires a running local test database, migrated schema, seeded CRM user, and
 * PLAYWRIGHT_TEST_STORAGE_STATE / auth setup (see playwright.config.ts).
 */
test.describe("Phase 2: Public enquiry submission to CRM record", () => {
  test("public submit shows ref ID, tracking link opens, and record appears in CRM", async ({
    browser,
  }) => {
    const uniqueSuffix = Date.now().toString().slice(-6);
    const visitorName = `TEST-Enquiry-${uniqueSuffix}`;
    const visitorCompany = `TEST-Pharma-${uniqueSuffix}`;
    const visitorEmail = `test-enquiry-${uniqueSuffix}@example.test`;
    const visitorMobile = `98765${uniqueSuffix.slice(-5)}`;

    // 1) Anonymous visitor submits via /en/contact
    const publicContext = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
    const publicPage = await publicContext.newPage();

    await publicPage.goto("/en/contact?type=BRAND_OWNER");
    await publicPage.getByLabel(/Full name/i).fill(visitorName);
    await publicPage.getByLabel(/Company \/ Brand name/i).fill(visitorCompany);
    await publicPage.getByLabel(/Mobile/i).fill(visitorMobile);
    await publicPage.getByLabel(/^Email/i).fill(visitorEmail);
    await publicPage.getByLabel(/Expected monthly quantity/i).fill("5000");
    await publicPage.getByLabel(/Message/i).fill(`Phase 2 E2E test ${uniqueSuffix}`);

    await publicPage.getByRole("button", { name: /Submit enquiry/i }).click();

    await expect(publicPage.getByRole("heading", { name: /Thank you/i })).toBeVisible({
      timeout: 15_000,
    });

    const refText = await publicPage.getByText(/ZH-\d{4}-\d+/).first().textContent();
    expect(refText).toBeTruthy();
    const refId = refText!.trim();

    const trackingHref = await publicPage
      .getByRole("link", { name: /Track enquiry status/i })
      .getAttribute("href");
    expect(trackingHref).toBeTruthy();

    // 2) Tracking link opens publicly and shows the submitted reference ID
    await publicPage.goto(trackingHref!);
    await expect(publicPage.getByRole("heading", { name: /Track your enquiry/i })).toBeVisible();
    await expect(publicPage.getByText(refId)).toBeVisible();
    await publicContext.close();

    // 3) Authenticated CRM user sees the enquiry immediately in CRM Enquiries
    const crmContext = await browser.newContext();
    const crmPage = await crmContext.newPage();
    await crmPage.goto("/en/crm/enquiries");
    await expect(crmPage.getByText(refId)).toBeVisible({ timeout: 15_000 });
    await crmPage.getByText(refId).first().click();

    await expect(crmPage.getByText(visitorName)).toBeVisible();
    await expect(crmPage.getByText(visitorCompany)).toBeVisible();
    await expect(crmPage.getByText("5000")).toBeVisible();
    await crmContext.close();
  });
});
