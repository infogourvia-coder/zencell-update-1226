import Container from "../components/ui/Container";
import { getDashboardKPIs } from "@/actions/reports/dashboard";
import { parseSearchParamsToFilters } from "@/actions/reports/types";
import { KPICard } from "@/components/reports/KPICard";
import { DateRangePicker } from "@/components/reports/DateRangePicker";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { getDefaultCurrency } from "@/lib/currency";
import { getEnquiryReport } from "@/actions/reports/enquiries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ENQUIRY_SOURCE_LABELS, ENQUIRY_TYPE_LABELS } from "@/lib/enquiries";
import Link from "next/link";

type Props = {
  searchParams: Promise<Record<string, string | undefined>>;
};

export default async function ReportsPage({ searchParams }: Props) {
  const resolvedParams = await searchParams;
  const params = new URLSearchParams(
    Object.entries(resolvedParams).filter(
      (entry): entry is [string, string] => entry[1] !== undefined
    )
  );
  const filters = parseSearchParamsToFilters(params);
  const cookieStore = await cookies();
  const defaultCurrency = await getDefaultCurrency();
  const displayCurrency = cookieStore.get("display_currency")?.value || defaultCurrency;
  const [kpis, enquiryReport] = await Promise.all([
    getDashboardKPIs(filters, displayCurrency),
    getEnquiryReport({ from: filters.dateFrom, to: filters.dateTo }).catch(() => null),
  ]);
  const t = await getTranslations("ReportsPage");
  const dateParams = params.toString();

  return (
    <Container title={t("title")} description={t("description")}>
      <div className="space-y-6 pt-4">
        <Suspense>
          <DateRangePicker />
        </Suspense>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {kpis.map((kpi) => (
            <KPICard key={kpi.label} kpi={kpi} dateParams={dateParams} displayCurrency={displayCurrency} />
          ))}
        </div>

        {enquiryReport ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">Enquiries by source ({enquiryReport.total})</CardTitle>
                    <p className="text-xs text-muted-foreground">Selected report period</p>
                  </div>
                  <Link href={`/reports/enquiries?${dateParams}`} className="text-xs text-primary hover:underline">Open report</Link>
                </div>
              </CardHeader>
              <CardContent>
                {enquiryReport.bySource.length === 0 ? (
                  <div className="text-sm text-muted-foreground">No enquiries in this period.</div>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {enquiryReport.bySource.map((row) => (
                      <div key={row.name} className="rounded-md border px-3 py-2">
                        <div className="text-xs text-muted-foreground">
                          {ENQUIRY_SOURCE_LABELS[row.name as keyof typeof ENQUIRY_SOURCE_LABELS] ?? row.name}
                        </div>
                        <div className="text-xl font-semibold">{row.value}</div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Enquiry pipeline snapshot</CardTitle>
                <p className="text-xs text-muted-foreground">Conversion: enquiry to deal (linked opportunity)</p>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid gap-2 sm:grid-cols-3">
                  <div className="rounded-md border px-3 py-2"><div className="text-xs text-muted-foreground">Conversion</div><div className="text-xl font-semibold">{enquiryReport.conversionRate}%</div></div>
                  <div className="rounded-md border px-3 py-2"><div className="text-xs text-muted-foreground">Converted</div><div className="text-xl font-semibold">{enquiryReport.convertedCount}</div></div>
                  <div className="rounded-md border px-3 py-2"><div className="text-xs text-muted-foreground">Avg response</div><div className="text-xl font-semibold">{enquiryReport.avgResponseHours == null ? "—" : `${enquiryReport.avgResponseHours}h`}</div></div>
                </div>
                <div className="space-y-1">
                  {enquiryReport.byType.slice(0, 4).map((row) => (
                    <div key={row.name} className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">{ENQUIRY_TYPE_LABELS[row.name as keyof typeof ENQUIRY_TYPE_LABELS] ?? row.name}</span>
                      <span className="font-medium">{row.value}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        ) : null}
      </div>
    </Container>
  );
}
