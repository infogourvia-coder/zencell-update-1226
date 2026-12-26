import {
  canPublishCatalogueRow,
  escapeCsvCell,
  mergeManuallyEditedFields,
} from "@/lib/catalogue-cms";
import { checkRateLimit } from "@/lib/rate-limit";

describe("Phase 3: Catalogue CMS helpers & security", () => {
  test("escapeCsvCell prevents CSV formula injection and quotes special chars", () => {
    expect(escapeCsvCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(escapeCsvCell("+123")).toBe("'+123");
    expect(escapeCsvCell("hello, world")).toBe('"hello, world"');
    expect(escapeCsvCell('say "hi"')).toBe('"say ""hi"""');
    expect(escapeCsvCell(null)).toBe("");
  });

  test("canPublishCatalogueRow blocks needs_verification without checkbox confirmation", () => {
    expect(canPublishCatalogueRow({ draftReason: "needs_verification", verifiedAgainstApproval: false })).toEqual({
      ok: false,
      error: expect.stringMatching(/Verified against approval letter/i),
    });
    expect(canPublishCatalogueRow({ draftReason: "needs_verification", verifiedAgainstApproval: false }, true)).toEqual({
      ok: true,
    });
    expect(canPublishCatalogueRow({ draftReason: "needs_verification", verifiedAgainstApproval: true })).toEqual({
      ok: true,
    });
    expect(canPublishCatalogueRow({ draftReason: "duplicate_formulation", verifiedAgainstApproval: false })).toEqual({
      ok: true,
    });
  });

  test("mergeManuallyEditedFields preserves previously locked fields and appends newly changed ones", () => {
    const merged = mergeManuallyEditedFields(
      ["seoTitle"],
      { name: "Old", strength: "500mg", composition: "Exact A" },
      { name: "New", strength: "500mg", composition: "Exact A" }
    );
    expect(merged.sort()).toEqual(["name", "seoTitle"]);
  });

  test("login rate limiter enforces max attempts per window", () => {
    const key = `test-auth-rl-${Date.now()}`;
    for (let i = 0; i < 15; i++) {
      expect(checkRateLimit(key, { windowMs: 60_000, max: 15 }).ok).toBe(true);
    }
    expect(checkRateLimit(key, { windowMs: 60_000, max: 15 }).ok).toBe(false);
  });
});
