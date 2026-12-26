import { MAJOR_TAB_ROUTES, TAB_HELP_GUIDES } from "@/lib/guides/tab-guides";

describe("Phase 13: Built-in Tab Guides & Responsive Route Registry", () => {
  test("every tab guide contains required plain-language sections", () => {
    const entries = Object.entries(TAB_HELP_GUIDES);
    expect(entries.length).toBeGreaterThanOrEqual(5);
    for (const [, guide] of entries) {
      expect(guide.title.trim().length).toBeGreaterThan(0);
      expect(guide.purpose.trim().length).toBeGreaterThan(10);
      expect(guide.whoUsesIt.trim().length).toBeGreaterThan(0);
      expect(guide.nextStep?.trim().length).toBeGreaterThan(0);
      expect(guide.receivingModule?.trim().length).toBeGreaterThan(0);
      expect((guide.statuses ?? []).length).toBeGreaterThan(0);
    }
  });

  test("major tab route registry covers CRM, ERP, Campaigns, Reports, and Admin", () => {
    expect(MAJOR_TAB_ROUTES).toContain("/en/crm/enquiries");
    expect(MAJOR_TAB_ROUTES).toContain("/en/crm/orders");
    expect(MAJOR_TAB_ROUTES).toContain("/en/erp/planning");
    expect(MAJOR_TAB_ROUTES).toContain("/en/erp/procurement");
    expect(MAJOR_TAB_ROUTES).toContain("/en/erp/batches");
    expect(MAJOR_TAB_ROUTES).toContain("/en/erp/quality");
    expect(MAJOR_TAB_ROUTES).toContain("/en/erp/dispatch");
    expect(MAJOR_TAB_ROUTES).toContain("/en/campaigns");
    expect(MAJOR_TAB_ROUTES).toContain("/en/reports/operations");
    expect(MAJOR_TAB_ROUTES).toContain("/en/admin/health");
  });
});
