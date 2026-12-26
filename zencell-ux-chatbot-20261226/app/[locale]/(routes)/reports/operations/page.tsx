import Link from "next/link";
import { getExecutiveOperationsReport } from "@/actions/reports/executive-dashboard";
import type { ReportDateRangeKey } from "@/lib/reports/executive-metrics";
import Container from "../../components/ui/Container";
import { HelpDrawer } from "@/components/shared/HelpDrawer";

export const dynamic = "force-dynamic";

const RANGES: Array<{ key: ReportDateRangeKey; label: string }> = [
  { key: "today", label: "Today" },
  { key: "7d", label: "Last 7 Days" },
  { key: "30d", label: "Last 30 Days" },
  { key: "all", label: "All Time" },
];

const HELP_GUIDE = {
  title: "Executive Operations & ERP Reports",
  purpose:
    "Live counts and currency-separated pipeline totals across CRM, planning, manufacturing, RM/PM shortages, QC/QA, finished goods, and dispatch.",
  whoUsesIt: "Management, Admins, Accounts, QA, and Sales leads.",
  requiredInfo: [
    "Date filter applies in the configured business timezone (default Asia/Kolkata).",
    "Pipeline totals are grouped strictly by currency — never added across currencies without conversion.",
    "CSV exports are protected against spreadsheet formula injection.",
  ],
  nextStep: "Click any metric card to open its matching drill-down list.",
};

export default async function OperationsReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  const sp = await searchParams;
  const rawRange = (sp?.range || "today") as ReportDateRangeKey;
  const range: ReportDateRangeKey = ["today", "7d", "30d", "all"].includes(rawRange)
    ? rawRange
    : "today";

  const res = await getExecutiveOperationsReport(range);

  return (
    <Container
      title="Operations & ERP Dashboard"
      description="Live CRM, planning, batch, shortage, QC/QA, FG, and dispatch metrics with matching drill-down links and safe CSV/XLSX exports."
    >
      <div className="space-y-4 overflow-x-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {RANGES.map((r) => (
              <Link
                key={r.key}
                href={`/reports/operations?range=${r.key}`}
                className={`inline-flex h-9 items-center rounded-md border px-3 text-xs font-medium ${
                  range === r.key
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-background hover:bg-muted"
                }`}
              >
                {r.label}
              </Link>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`/api/reports/operations/export?range=${range}&format=csv`}
              className="inline-flex h-9 items-center rounded-md border px-3 text-xs font-medium hover:bg-muted"
            >
              Export CSV
            </a>
            <a
              href={`/api/reports/operations/export?range=${range}&format=xlsx`}
              className="inline-flex h-9 items-center rounded-md border px-3 text-xs font-medium hover:bg-muted"
            >
              Export XLSX
            </a>
            <HelpDrawer guide={HELP_GUIDE} />
          </div>
        </div>

        {res.state === "migrationRequired" ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            One or more ERP/CRM tables are pending database migration. Run `pnpm db:deploy` after backup.
          </div>
        ) : null}

        {res.state === "error" ? (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
            {res.error}
          </div>
        ) : null}

        {res.state === "ok" ? (
          <>
            <p className="text-xs text-muted-foreground">
              Range: <strong>{res.data.rangeLabel}</strong> · Business Timezone: <strong>{res.data.timeZone}</strong>
            </p>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {res.data.metrics.map((m) => (
                <Link
                  key={m.key}
                  href={m.drillDownHref}
                  className="block rounded-lg border bg-card p-4 transition-colors hover:border-primary/60 hover:bg-muted/30"
                >
                  <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {m.label}
                  </div>
                  <div className="mt-2 text-2xl font-bold tabular-nums">{m.count}</div>
                  {m.currencyBreakdown && m.currencyBreakdown.length > 0 ? (
                    <div className="mt-2 space-y-0.5 text-xs text-muted-foreground">
                      {m.currencyBreakdown.map((c) => (
                        <div key={c.currency}>
                          {c.currency}: <strong className="text-foreground">{c.total}</strong>
                        </div>
                      ))}
                    </div>
                  ) : null}
                  <div className="mt-2 text-[11px] text-primary">View drill-down →</div>
                </Link>
              ))}
            </div>
          </>
        ) : null}
      </div>
    </Container>
  );
}
