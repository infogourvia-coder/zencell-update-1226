import { getEnquiryReport } from "@/actions/reports/enquiries";
import { getCampaignAttributionReport } from "@/actions/reports/campaign-value";
import { parseSearchParamsToFilters } from "@/actions/reports/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ReportPageLayout } from "@/components/reports/ReportPageLayout";
import { EnquiryReportClient } from "./components/EnquiryReportClient";
import { ENQUIRY_SOURCE_LABELS, ENQUIRY_TYPE_LABELS } from "@/lib/enquiries";

type Props = { searchParams: Promise<Record<string, string | undefined>> };

function label(name: string, map: Record<string, string>) {
  return map[name] ?? name.replace(/_/g, " ");
}

function Rows({ rows, labelMap }: { rows: { name: string; value: number }[]; labelMap?: Record<string, string> }) {
  if (!rows.length) return <div className="text-sm text-muted-foreground">No data.</div>;
  return (
    <div className="space-y-2">
      {rows.map((r) => (
        <div key={r.name} className="flex items-center justify-between gap-4 text-sm">
          <span className="truncate">{labelMap ? label(r.name, labelMap) : r.name}</span>
          <span className="font-medium tabular-nums">{r.value}</span>
        </div>
      ))}
    </div>
  );
}

export default async function EnquiriesReportPage({ searchParams }: Props) {
  const resolvedParams = await searchParams;
  const params = new URLSearchParams(
    Object.entries(resolvedParams).filter((entry): entry is [string, string] => entry[1] !== undefined)
  );
  const filters = parseSearchParamsToFilters(params);
  const [report, campaignRows] = await Promise.all([
    getEnquiryReport({ from: filters.dateFrom, to: filters.dateTo }),
    getCampaignAttributionReport({ from: filters.dateFrom, to: filters.dateTo }),
  ]);
  const dataset = resolvedParams.dataset || "source";

  if (!report) {
    return (
      <ReportPageLayout title="Enquiries" description="Enquiry attribution and pipeline report." category="enquiries" currentFilters={params.toString()}>
        <div className="p-4 text-sm text-muted-foreground">Unauthorized.</div>
      </ReportPageLayout>
    );
  }

  return (
    <ReportPageLayout
      title="Enquiries"
      description="Lead/enquiry volume, pipeline, attribution and response metrics."
      category="enquiries"
      currentFilters={params.toString()}
      dataset={dataset}
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Total enquiries</CardTitle></CardHeader><CardContent><div className="text-3xl font-semibold">{report.total}</div><p className="text-xs text-muted-foreground mt-1">Selected period</p></CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">New today</CardTitle></CardHeader><CardContent><div className="text-3xl font-semibold">{report.today}</div></CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">New this week</CardTitle></CardHeader><CardContent><div className="text-3xl font-semibold">{report.thisWeek}</div><p className="text-xs text-muted-foreground mt-1">Mon–today</p></CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Avg response time</CardTitle></CardHeader><CardContent><div className="text-3xl font-semibold">{report.avgResponseHours == null ? "—" : `${report.avgResponseHours}h`}</div><p className="text-xs text-muted-foreground mt-1">Created to first note ({report.responseSampleCount} samples)</p></CardContent></Card>
        <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Conversion rate</CardTitle></CardHeader><CardContent><div className="text-3xl font-semibold">{report.conversionRate}%</div><p className="text-xs text-muted-foreground mt-1">{report.conversionLabel} ({report.convertedCount}/{report.total})</p></CardContent></Card>
      </div>

      <EnquiryReportClient currentDataset={dataset} />

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <Card><CardHeader><CardTitle className="text-base">By source</CardTitle></CardHeader><CardContent><Rows rows={report.bySource} labelMap={ENQUIRY_SOURCE_LABELS as Record<string, string>} /></CardContent></Card>
        <Card><CardHeader><CardTitle className="text-base">By type</CardTitle></CardHeader><CardContent><Rows rows={report.byType} labelMap={ENQUIRY_TYPE_LABELS as Record<string, string>} /></CardContent></Card>
        <Card><CardHeader><CardTitle className="text-base">Pipeline by stage</CardTitle></CardHeader><CardContent><Rows rows={report.byStage} /></CardContent></Card>
        <Card><CardHeader><CardTitle className="text-base">By state</CardTitle></CardHeader><CardContent><Rows rows={report.byState} /></CardContent></Card>
        <Card><CardHeader><CardTitle className="text-base">Top territories</CardTitle></CardHeader><CardContent><Rows rows={report.byTerritory} /></CardContent></Card>
        <Card><CardHeader><CardTitle className="text-base">By campaign (UTM)</CardTitle></CardHeader><CardContent><Rows rows={report.byCampaign} /></CardContent></Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Campaign Performance (Enquiries → Orders → Value)</CardTitle>
        </CardHeader>
        <CardContent>
          {campaignRows.length === 0 ? (
            <p className="text-sm text-muted-foreground">No campaign attribution data yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/30 text-left">
                    <th className="p-2">Campaign / Source</th>
                    <th className="p-2 text-right">Enquiries</th>
                    <th className="p-2 text-right">Orders</th>
                    <th className="p-2 text-right">Order Value</th>
                  </tr>
                </thead>
                <tbody>
                  {campaignRows.map((row) => (
                    <tr key={row.campaign} className="border-b last:border-b-0">
                      <td className="p-2 font-medium">{row.campaign}</td>
                      <td className="p-2 text-right tabular-nums">{row.enquiries}</td>
                      <td className="p-2 text-right tabular-nums">{row.orders}</td>
                      <td className="p-2 text-right tabular-nums">
                        ₹{row.orderValue.toLocaleString("en-IN")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </ReportPageLayout>
  );
}
