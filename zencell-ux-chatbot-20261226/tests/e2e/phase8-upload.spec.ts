import { test, expect } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

test.describe("Phase 8 upload limits (API)", () => {
  test("rejects unsupported file type", async ({ request }) => {
    const res = await request.post("/api/public/enquiries/upload", {
      multipart: {
        file: {
          name: "notes.txt",
          mimeType: "text/plain",
          buffer: Buffer.from("not a supported document"),
        },
      },
    });
    expect([400, 415]).toContain(res.status());
  });

  test("rejects oversized file", async ({ request }) => {
    const big = Buffer.alloc(6 * 1024 * 1024, 0x41);
    const res = await request.post("/api/public/enquiries/upload", {
      multipart: {
        file: {
          name: "large.pdf",
          mimeType: "application/pdf",
          buffer: big,
        },
      },
    });
    expect([400, 413, 415]).toContain(res.status());
  });
});
