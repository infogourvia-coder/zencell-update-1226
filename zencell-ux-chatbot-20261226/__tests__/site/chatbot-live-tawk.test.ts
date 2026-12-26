import fs from "node:fs";
import path from "node:path";
import { getTawkConfig } from "@/lib/tawk";

describe("Chatbot Prompt D — Tawk.to live chat, CSP, and Privacy Policy", () => {
  test("validates Tawk IDs safely and returns null when missing or malformed", () => {
    expect(getTawkConfig("", "default")).toBeNull();
    expect(getTawkConfig("prop123", "")).toBeNull();
    expect(getTawkConfig("bad/id", "w1")).toBeNull();
    expect(getTawkConfig("prop123", "widget_abc")).toEqual({
      propertyId: "prop123",
      widgetId: "widget_abc",
      scriptUrl: "https://embed.tawk.to/prop123/widget_abc",
    });
  });

  test("CSP allows only required Tawk.to domains", () => {
    const cfg = fs.readFileSync(path.join(process.cwd(), "next.config.js"), "utf8");
    expect(cfg).toContain("https://embed.tawk.to");
    expect(cfg).toContain("https://*.tawk.to");
    expect(cfg).toContain("wss://*.tawk.to");
  });

  test("Privacy Policy discloses both Google Gemini and Tawk.to", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "app/[locale]/(site)/privacy-policy/page.tsx"),
      "utf8"
    );
    expect(src).toContain("Google Gemini");
    expect(src).toContain("Tawk.to");
  });

  test("Tawk helper hides default bubble and only loads on demand", () => {
    const src = fs.readFileSync(path.join(process.cwd(), "lib/tawk.ts"), "utf8");
    expect(src).toContain("hideWidget");
    expect(src).toContain("maximize");
    expect(src).toContain("onChatMinimized");
    expect(src).toContain("onerror");
  });
});
