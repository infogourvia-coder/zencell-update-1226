import { Suspense } from "react";
import Link from "next/link";
import { CheckSquare, Inbox, MessageSquare, Radar } from "lucide-react";
import Container from "../../components/ui/Container";
import CrmTableSkeleton from "@/components/skeletons/crm-table-skeleton";
import { getOrders } from "@/actions/crm/orders/get-orders";
import { STAGE_LABELS } from "@/lib/orders/workflow";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { NewOrderDialog } from "./NewOrderDialog";
import { HelpDrawer } from "@/components/shared/HelpDrawer";
import { TAB_HELP_GUIDES } from "@/lib/guides/tab-guides";

const STATUS_LABELS: Record<string, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Submitted",
  CONFIRMED: "Confirmed",
  IN_PRODUCTION: "In production",
  QC_PENDING: "QC pending",
  QC_HOLD: "QC hold",
  READY_FOR_DISPATCH: "Ready for dispatch",
  PARTIALLY_DISPATCHED: "Partially dispatched",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

const OrdersContent = async () => {
  let orders: any[] = [];
  let migrationRequired = false;

  try {
    const result = await getOrders();
    orders = (result as any).data ?? [];
    migrationRequired = Boolean((result as any).migrationRequired);
  } catch {
    orders = [];
    migrationRequired = true;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/crm/tracking">
              <Radar className="mr-2 h-4 w-4" />
              Where is my product
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href="/crm/tasks">
              <CheckSquare className="mr-2 h-4 w-4" />
              My tasks today
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href="/crm/incoming-pos">
              <Inbox className="mr-2 h-4 w-4" />
              PO to review
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href="/crm/messages">
              <MessageSquare className="mr-2 h-4 w-4" />
              Messages to send
            </Link>
          </Button>
        </div>
        <div className="flex items-center gap-2">
          <HelpDrawer guide={TAB_HELP_GUIDES.orders} />
          <NewOrderDialog disabled={migrationRequired} />
        </div>
      </div>

      {migrationRequired ? (
        <Card className="border-amber-300 bg-amber-50/50">
          <CardHeader>
            <CardTitle>Order / manufacturing schema pending migration</CardTitle>
            <p className="text-sm text-muted-foreground">
              Apply <code>prisma/migrations/20261222150000_phase7_task_engine_tracking</code> in development/staging (with owner approval) to enable live orders, tasks, and tracking.
            </p>
          </CardHeader>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Orders ({orders.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order #</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Stage</TableHead>
                  <TableHead>QA</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Batches</TableHead>
                  <TableHead>Dispatches</TableHead>
                  <TableHead>Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {migrationRequired ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center text-muted-foreground">
                      Migration pending — no order table available yet.
                    </TableCell>
                  </TableRow>
                ) : orders.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center text-muted-foreground">
                      No orders found. Create your first order above.
                    </TableCell>
                  </TableRow>
                ) : (
                  orders.map((o: any) => (
                    <TableRow key={o.id}>
                      <TableCell className="font-medium">
                        <Link href={`/crm/orders/${o.id}`} className="text-primary underline-offset-4 hover:underline">
                          {o.order_number}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Badge variant={o.status === "QC_HOLD" ? "destructive" : "secondary"}>
                          {STATUS_LABELS[o.status] ?? o.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {o.current_stage ? STAGE_LABELS[o.current_stage] ?? o.current_stage : "PO"}
                      </TableCell>
                      <TableCell>
                        {o.qa_released ? (
                          <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">Released</Badge>
                        ) : o.status === "QC_HOLD" ? (
                          <Badge variant="destructive">Hold</Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">Pending</span>
                        )}
                      </TableCell>
                      <TableCell>{o._count?.items ?? o.items?.length ?? 0}</TableCell>
                      <TableCell>{o._count?.manufacturing_batches ?? o.manufacturing_batches?.length ?? 0}</TableCell>
                      <TableCell>{o._count?.dispatches ?? o.dispatches?.length ?? 0}</TableCell>
                      <TableCell>{o.createdAt ? new Date(o.createdAt).toLocaleDateString() : "—"}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default async function OrdersPage() {
  return (
    <Container
      title="Orders & Manufacturing"
      description="PO → RM/PM → Production → QC → QA → Dispatch tracking."
    >
      <Suspense fallback={<CrmTableSkeleton />}>
        <OrdersContent />
      </Suspense>
    </Container>
  );
}
