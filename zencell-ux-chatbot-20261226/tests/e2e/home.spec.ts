import { test, expect } from "@playwright/test";

test.describe("Sign-in page", () => {
  test("renders the sign-in page", async ({ page }) => {
    await page.goto("/en/sign-in");

    // Page renders with the correct title and heading
    await expect(page).toHaveTitle(/Zencell CRM/);
    await expect(page.getByRole("heading", { name: /Sign in to Zencell CRM/i })).toBeVisible();

    // The auth form is present (shadcn Card renders as div, not role="form")
    await expect(page.getByText("Welcome back").first()).toBeVisible();
    await expect(page.getByLabel("Work email")).toBeVisible();
    await expect(page.getByRole("button", { name: "Send verification code" })).toBeVisible();
  });
});
