import { test, expect, type Page } from "@playwright/test";

const TEST_USER_EMAIL = process.env.TEST_USER_EMAIL || "";
const TEST_USER_PASSWORD = process.env.TEST_USER_PASSWORD || "";

async function loginWithPassword(page: Page, email: string, password: string) {
  await page.goto("/en/sign-in");
  await expect(page.getByLabel(/email/i)).toBeVisible();
  await page.getByLabel(/email/i).fill(email);
  await page.getByLabel(/password/i).fill(password);
  await page.getByRole("button", { name: /sign in|login/i }).click();

  await page.waitForURL(
    (url) =>
      /^\/(en|hi)(\/|$)/.test(url.pathname) &&
      !url.pathname.includes("sign-in") &&
      !url.pathname.includes("login"),
    { timeout: 15000 }
  );
}

test.describe("Phase 11 password auth (requires test env)", () => {
  test.skip(
    !TEST_USER_EMAIL || !TEST_USER_PASSWORD,
    "requires TEST_USER_EMAIL and TEST_USER_PASSWORD"
  );

  test.use({ storageState: { cookies: [], origins: [] } });

  test("login with email and password works end-to-end", async ({ page }) => {
    await loginWithPassword(page, TEST_USER_EMAIL, TEST_USER_PASSWORD);
    await expect(page).not.toHaveURL(/sign-in|login/);
    await expect(page.locator("body")).toBeVisible();
  });

  test("public sign-up endpoint is disabled", async ({ request }) => {
    const res = await request.post("/api/auth/sign-up/email", {
      data: {
        name: "Unauthorized Signup",
        email: `blocked-${Date.now()}@example.com`,
        password: "Password123!@#",
      },
    });
    expect(res.ok()).toBeFalsy();
  });
});

test.describe("Phase 11 role restrictions (requires viewer credentials)", () => {
  test.skip(
    !process.env.TEST_VIEWER_EMAIL || !process.env.TEST_VIEWER_PASSWORD,
    "requires TEST_VIEWER_EMAIL and TEST_VIEWER_PASSWORD"
  );

  test("non-admin user cannot access admin-only area", async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await ctx.newPage();

    await loginWithPassword(
      page,
      process.env.TEST_VIEWER_EMAIL!,
      process.env.TEST_VIEWER_PASSWORD!
    );

    await page.goto("/en/admin/settings");
    const url = new URL(page.url());
    const deniedVisible = await page
      .getByText(/only administrators|forbidden|not authorized|access denied|permission/i)
      .first()
      .isVisible()
      .catch(() => false);

    expect(
      deniedVisible || !/^\/(en|hi)\/admin(\/|$)/.test(url.pathname),
      "non-admin must not access admin settings"
    ).toBeTruthy();

    await ctx.close();
  });
});
