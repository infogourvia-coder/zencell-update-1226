import { test as setup, expect } from "@playwright/test";
import path from "path";

const authFile = path.join(__dirname, "../playwright/.auth/user.json");
const TEST_USER_EMAIL = process.env.TEST_USER_EMAIL || "";
const TEST_USER_PASSWORD = process.env.TEST_USER_PASSWORD || "";

setup("authenticate", async ({ page, context }) => {
  setup.skip(
    !TEST_USER_EMAIL || !TEST_USER_PASSWORD,
    "Set TEST_USER_EMAIL and TEST_USER_PASSWORD to run authenticated Playwright tests"
  );

  // Sign in via email + password (public sign-up and OTP test login are disabled).
  const signInRes = await context.request.post("/api/auth/sign-in/email", {
    data: {
      email: TEST_USER_EMAIL,
      password: TEST_USER_PASSWORD,
    },
  });
  expect(signInRes.ok(), "Password sign-in must succeed for TEST_USER_EMAIL").toBeTruthy();

  await page.goto("/en/dashboard");
  await page.waitForURL(
    (url) =>
      /^\/(en|hi)(\/|$)/.test(url.pathname) &&
      !url.pathname.includes("sign-in") &&
      !url.pathname.includes("login"),
    { timeout: 15000 }
  );

  await context.storageState({ path: authFile });
});
