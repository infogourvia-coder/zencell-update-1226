"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, ArrowRightCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { changeQuotationStatus } from "@/actions/crm/quotations";
import { convertQuotationToOrder } from "@/actions/crm/conversions";

export function QuotationDetailClient({ quotation }: { quotation: any }) {
  const router = useRouter();
  const [working, setWorking] = React.useState(false);
  const [rejectOpen, setRejectOpen] = React.useState(false);

  const handleStatus = async (status: "DRAFT" | "SENT" | "ACCEPTED" | "REJECTED" | "EXPIRED", reason?: string) => {
    setWorking(true);
    const res = await changeQuotationStatus({ id: quotation.id, status, reason });
    setWorking(false);
    if (!res.ok) {
      toast.error(res.error || "Failed to update status.");
      return;
    }
    toast.success(`Quotation marked ${status}.`);
    setRejectOpen(false);
    router.refresh();
  };

  const handleConvert = async () => {
    if (working) return;
    setWorking(true);
    const res = await convertQuotationToOrder(quotation.id);
    setWorking(false);
    if (!res.ok) {
      toast.error(res.error || "Failed to convert to Sales Order.");
      return;
    }
    toast.success(
      res.alreadyConverted
        ? `Already converted to ${res.orderNumber}.`
        : `Created Sales Order ${res.orderNumber}.`
    );
    router.push(`/crm/orders/${res.id}`);
  };

  const cur = quotation.currency || "INR";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={quotation.status} />
          <span className="font-mono text-xs text-muted-foreground">
            Revision {quotation.revision_number}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm" variant="outline">
            <a href={`/api/crm/quotations/${quotation.id}/pdf`} target="_blank" rel="noreferrer">
              <Download className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Download PDF
            </a>
          </Button>
          {quotation.status === "DRAFT" ? (
            <Button size="sm" variant="outline" disabled={working} onClick={() => handleStatus("SENT")}>
              Mark Sent
            </Button>
          ) : null}
          {quotation.status === "SENT" || quotation.status === "DRAFT" ? (
            <>
              <Button size="sm" variant="outline" disabled={working} onClick={() => setRejectOpen(true)}>
                Mark Rejected
              </Button>
              <Button size="sm" disabled={working} onClick={handleConvert}>
                <ArrowRightCircle className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Convert to Sales Order
              </Button>
            </>
          ) : null}
          {quotation.convertedOrder ? (
            <Button asChild size="sm">
              <Link href={`/crm/orders/${quotation.convertedOrder.id}`}>
                Open Order {quotation.convertedOrder.order_number}
              </Link>
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Line Items</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead className="border-b text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3">Description</th>
                  <th className="py-2 pr-3 text-right">Qty</th>
                  <th className="py-2 pr-3 text-right">Rate</th>
                  <th className="py-2 pr-3 text-right">Disc %</th>
                  <th className="py-2 pr-3 text-right">Tax %</th>
                  <th className="py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {(quotation.lines || []).map((l: any) => (
                  <tr key={l.id}>
                    <td className="py-2 pr-3 font-medium">{l.description}</td>
                    <td className="py-2 pr-3 text-right">{l.quantity} {l.unit || ""}</td>
                    <td className="py-2 pr-3 text-right">{Number(l.unit_price).toFixed(2)}</td>
                    <td className="py-2 pr-3 text-right">{Number(l.discount_pct).toFixed(2)}%</td>
                    <td className="py-2 pr-3 text-right">{Number(l.tax_pct).toFixed(2)}%</td>
                    <td className="py-2 text-right font-semibold">{cur} {Number(l.line_total).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="ml-auto max-w-xs space-y-1 border-t pt-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span>{cur} {Number(quotation.subtotal).toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Discount</span>
                <span>{cur} {Number(quotation.discount_total).toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Tax</span>
                <span>{cur} {Number(quotation.tax_total).toFixed(2)}</span>
              </div>
              <div className="flex justify-between border-t pt-2 text-base font-bold">
                <span>Grand Total</span>
                <span>{cur} {Number(quotation.grand_total).toFixed(2)}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Details</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">Customer</p>
                <p className="font-medium">{quotation.account?.name || "—"}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Valid Until</p>
                <p className="font-medium">
                  {quotation.valid_until ? new Date(quotation.valid_until).toLocaleDateString("en-IN") : "—"}
                </p>
              </div>
              {quotation.status_reason ? (
                <div>
                  <p className="text-xs text-muted-foreground">Status Reason</p>
                  <p className="font-medium text-red-700">{quotation.status_reason}</p>
                </div>
              ) : null}
              {quotation.terms ? (
                <div>
                  <p className="text-xs text-muted-foreground">Terms</p>
                  <p className="whitespace-pre-wrap text-xs">{quotation.terms}</p>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Revisions</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-xs">
              {(quotation.revisions || []).length === 0 ? (
                <p className="text-muted-foreground">No revisions recorded.</p>
              ) : (
                quotation.revisions.map((rev: any) => (
                  <div key={rev.id} className="rounded-md border p-2">
                    <p className="font-semibold">Rev {rev.revision_number}</p>
                    <p className="text-muted-foreground">{rev.note || "Updated"}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {new Date(rev.createdAt).toLocaleString("en-IN")}
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Status History</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-xs">
              {(quotation.statusHistory || []).length === 0 ? (
                <p className="text-muted-foreground">No history yet.</p>
              ) : (
                quotation.statusHistory.map((h: any) => (
                  <div key={h.id} className="rounded-md border p-2">
                    <p className="font-semibold">{h.from_stage ? `${h.from_stage} → ` : ""}{h.to_stage}</p>
                    {h.reason ? <p className="text-muted-foreground">{h.reason}</p> : null}
                    <p className="text-[11px] text-muted-foreground">
                      {new Date(h.changed_at).toLocaleString("en-IN")}
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={rejectOpen}
        onOpenChange={setRejectOpen}
        title="Reject Quotation"
        description="Please record the reason this quotation was rejected."
        confirmLabel="Reject Quotation"
        destructive
        requireReason
        reasonLabel="Rejection reason"
        loading={working}
        onConfirm={async (reason) => {
          await handleStatus("REJECTED", reason);
        }}
      />
    </div>
  );
}
