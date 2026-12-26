import { test, expect } from "@playwright/test";
import { MAJOR_TAB_ROUTES } from "../../lib/guides/tab-guides";

/**
 * Phase 13 Responsive & Accessibility Check across 360, 390, 768, and 1440px viewports.
 * Requires a running ZenCell app with seeded test DB and authenticated session cookie
 * (run via `E2E_AUTH_EMAIL` / `E2E_AUTH_PASSWORD` when Docker/DB is available).
 */
const VIEWPORTS = [
  { name: "mobile-360", width: 360, height: 800 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1440", width: 1440, height: 900 },
] as const;

test.describe("Phase 13: Mobile Quality & Responsive Overflow Checks", () => {
  for (const vp of VIEWPORTS) {
    test(`no horizontal page overflow at ${vp.name} (${vp.width}px)`, async ({ page }) => {
      test.skip(
        !process.env.E2E_RUN_AUTHENTICATED,
        "Requires running app, local test DB, and authenticated E2E credentials."
      );
      await page.setViewportSize({ width: vp.width, height: vp.height });

      for (const route of MAJOR_TAB_ROUTES) {
        await page.goto(route, { waitUntil: "domcontentloaded" });
        const overflow = await page.evaluate(() => {
          return document.documentElement.scrollWidth - document.documentElement.clientWidth;
        });
        expect(overflow, `Horizontal overflow on ${route} at ${vp.width}px`).toBeLessThanOrEqual(2);

        // Help trigger should remain reachable when present
        const helpBtn = page.getByRole("button", { name: /^Help$/i });
        if ((await helpBtn.count()) > 0) {
          await expect(helpBtn.first()).toBeVisible();
        }
      }
    });
  }

  test("public contact enquiry form fits cleanly at 360px, 390px, 768px, and 1440px", async ({ page }) => {
    test.skip(
      !process.env.E2E_BASE_URL,
      "Requires running app server (set E2E_BASE_URL)."
    );
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/en/contact", { waitUntil: "domcontentloaded" });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      expect(overflow, `Horizontal overflow on /en/contact at ${vp.width}px`).toBeLessThanOrEqual(2);
    }
  });
});
