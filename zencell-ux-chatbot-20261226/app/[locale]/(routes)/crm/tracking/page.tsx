import Link from "next/link";
import { Search } from "lucide-react";
import Container from "../../components/ui/Container";
import { getWhereIsMyProductBoard } from "@/actions/crm/orders/tracking";
import { formatDurationInStage, STAGE_LABELS } from "@/lib/orders/workflow";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default async function TrackingBoardPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const sp = await searchParams;
  const query = typeof sp.q === "string" ? sp.q : "";
  const { data: rows, migrationRequired } = await getWhereIsMyProductBoard(query);

  return (
    <Container
      title="Where Is My Product?"
      description="Live tracking by order number, batch number, or product."
    >
      <div className="space-y-4">
        <form method="get" className="flex max-w-lg gap-2">
          <Input
            name="q"
            defaultValue={query}
            placeholder="Search order #, batch #, or product..."
          />
          <Button type="submit">
            <Search className="mr-2 h-4 w-4" />
            Search
          </Button>
        </form>

        {migrationRequired ? (
          <Card className="border-amber-300 bg-amber-50/50">
            <CardContent className="p-4 text-sm text-amber-900">
              Phase 7 migration is pending. Apply it in development/staging to view live product tracking.
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Active Orders ({rows.length})</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Order #</TableHead>
                      <TableHead>Product(s)</TableHead>
                      <TableHead>Batch</TableHead>
                      <TableHead>Current Stage</TableHead>
                      <TableHead>Owner</TableHead>
                      <TableHead>Time in Stage</TableHead>
                      <TableHead>Status / Delay</TableHead>
                      <TableHead>Next Step</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center text-muted-foreground">
                          No matching orders found.
                        </TableCell>
                      </TableRow>
                    ) : (
                      rows.map((r: any) => (
                        <TableRow key={r.id}>
                          <TableCell className="font-medium">
                            <Link
                              href={`/crm/orders/${r.id}`}
                              className="text-primary underline-offset-4 hover:underline"
                            >
                              {r.order_number}
                            </Link>
                          </TableCell>
                          <TableCell className="max-w-[200px] truncate">{r.products}</TableCell>
                          <TableCell>{r.batches}</TableCell>
                          <TableCell>
                            {r.current_stage ? STAGE_LABELS[r.current_stage] ?? r.current_stage : "PO"}
                          </TableCell>
                          <TableCell>{r.owners}</TableCell>
                          <TableCell>{formatDurationInStage(r.stage_entered_at)}</TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {r.status === "QC_HOLD" ? (
                                <Badge variant="destructive">QC Hold</Badge>
                              ) : r.qa_released ? (
                                <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">
                                  QA Released
                                </Badge>
                              ) : (
                                <Badge variant="secondary">{r.status}</Badge>
                              )}
                              {r.is_delayed ? (
                                <Badge variant="destructive">Delayed</Badge>
                              ) : null}
                            </div>
                          </TableCell>
                          <TableCell>{r.next_step}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </Container>
  );
}
