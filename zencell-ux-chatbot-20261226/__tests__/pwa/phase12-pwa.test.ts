import fs from "fs";
import path from "path";
import manifest from "@/app/manifest";

jest.mock("next-intl/middleware", () => {
  return jest.fn(() => () => ({ status: 200, headers: new Headers() }));
});
jest.mock("@/i18n/routing", () => ({
  routing: { locales: ["en", "hi"], defaultLocale: "en" },
}));
jest.mock("better-auth/cookies", () => ({
  getSessionCookie: jest.fn(() => null),
}));

describe("Phase 12: PWA install & safety", () => {
  test("manifest defines Zencell CRM standalone config and required icons", () => {
    const m = manifest();
    expect(m.name).toBe("Zencell CRM");
    expect(m.start_url).toBe("/en/dashboard");
    expect(m.display).toBe("standalone");
    expect(m.theme_color).toBe("#0B1F3A");
    expect(m.icons?.some((i) => i.sizes === "192x192")).toBe(true);
    expect(m.icons?.some((i) => i.sizes === "512x512")).toBe(true);
    expect(m.icons?.some((i) => i.purpose === "maskable")).toBe(true);
  });

  test("icon files and offline fallback exist in public/", () => {
    const root = process.cwd();
    expect(fs.existsSync(path.join(root, "public/icons/icon-192.png"))).toBe(true);
    expect(fs.existsSync(path.join(root, "public/icons/icon-512.png"))).toBe(true);
    expect(fs.existsSync(path.join(root, "public/icons/icon-maskable-512.png"))).toBe(true);
    expect(fs.existsSync(path.join(root, "public/icons/apple-touch-icon.png"))).toBe(true);
    expect(fs.existsSync(path.join(root, "public/offline.html"))).toBe(true);
  });

  test("service worker never caches /api/ or authenticated navigation responses", () => {
    const sw = fs.readFileSync(path.join(process.cwd(), "public/sw.js"), "utf8");
    expect(sw).toContain('url.pathname.startsWith("/api/")');
    expect(sw).toContain('req.mode === "navigate"');
    expect(sw).toContain('caches.match("/offline.html")');
    expect(sw).toContain("skipWaiting");
  });

  test("proxy does not redirect manifest, sw.js, or icons", async () => {
    const { proxy } = await import("@/proxy");
    const { NextRequest } = await import("next/server");
    for (const p of ["/manifest.webmanifest", "/sw.js", "/offline.html", "/icons/icon-192.png"]) {
      const req = new NextRequest(`https://zencellhealthcare.com${p}`, {
        headers: { host: "zencellhealthcare.com" },
      });
      const res = await proxy(req);
      expect(res.headers.get("location")).toBeNull();
    }
  });
});
