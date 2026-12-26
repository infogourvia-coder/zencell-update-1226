"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileText, Mail, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  createOrderFromIncomingPo,
  rejectIncomingPo,
} from "@/actions/crm/orders/incoming-pos";

export function IncomingPosClient({ rows }: { rows: any[] }) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string | null>(
    rows.find((r) => r.status === "PENDING_REVIEW")?.id ?? rows[0]?.id ?? null
  );
  const selected = rows.find((r) => r.id === selectedId) ?? null;

  const [busy, setBusy] = useState(false);
  const [orderNumber, setOrderNumber] = useState(selected?.po_number ?? "");
  const [customerName, setCustomerName] = useState(selected?.customer_name ?? "");
  const [productName, setProductName] = useState("");
  const [quantity, setQuantity] = useState("100");
  const [unit, setUnit] = useState("boxes");
  const [rate, setRate] = useState("");
  const [dispatchDate, setDispatchDate] = useState("");
  const [remarks, setRemarks] = useState("");

  const selectRow = (row: any) => {
    setSelectedId(row.id);
    setOrderNumber(row.po_number ?? "");
    setCustomerName(row.customer_name ?? "");
    setProductName("");
    setQuantity("100");
    setRate("");
    setRemarks("");
  };

  const submitOrder = async (confirmImmediately: boolean) => {
    if (!selected) return;
    setBusy(true);
    try {
      const res = await createOrderFromIncomingPo({
        incomingPoId: selected.id,
        order_number: orderNumber,
        customer_name: customerName,
        product_name: productName,
        quantity: Number(quantity),
        unit,
        rate,
        expected_dispatch_date: dispatchDate || null,
        remarks,
        confirm_immediately: confirmImmediately,
      });
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      toast.success(
        confirmImmediately
          ? `Order ${res.orderNumber} created & confirmed (tasks started)`
          : `Draft order ${res.orderNumber} created`
      );
      router.push(`/crm/orders/${res.orderId}`);
      router.refresh();
    } catch {
      toast.error("Could not create order");
    } finally {
      setBusy(false);
    }
  };

  const reject = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      const res = await rejectIncomingPo({ incomingPoId: selected.id });
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Marked as rejected");
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  if (rows.length === 0) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-sm text-muted-foreground">
          No incoming Gmail POs waiting for review yet. Configure the Google Apps Script trigger using{" "}
          <code>docs/gmail-po-apps-script.gs</code>.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Incoming Queue ({rows.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {rows.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => selectRow(r)}
              className={[
                "w-full rounded-md border p-3 text-left transition-colors",
                selectedId === r.id ? "border-primary bg-muted/50" : "hover:bg-muted/30",
              ].join(" ")}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-sm font-semibold">
                  {r.po_number || r.subject || "Untitled PO"}
                </span>
                <Badge variant={r.status === "PENDING_REVIEW" ? "default" : "secondary"}>
                  {r.status === "PENDING_REVIEW"
                    ? "To review"
                    : r.status === "ORDER_CREATED"
                    ? "Order created"
                    : r.status}
                </Badge>
              </div>
              <p className="mt-1 truncate text-xs text-muted-foreground">
                {r.customer_name || r.from_email || "Unknown sender"}
              </p>
            </button>
          ))}
        </CardContent>
      </Card>

      {selected ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Email content is shown as plain text data only. Verify customer, product, quantity, rate, and delivery date before creating an order.
            </span>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Mail className="h-4 w-4" />
                {selected.subject || "(No subject)"}
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                From: {selected.from_name ? `${selected.from_name} ` : ""}
                {selected.from_email || "Unknown"}
                {selected.received_at
                  ? ` · ${new Date(selected.received_at).toLocaleString()}`
                  : ""}
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              <pre className="max-h-56 overflow-auto whitespace-pre-wrap rounded-md border bg-muted/30 p-3 font-sans text-sm">
                {selected.body_text || "(No text content)"}
              </pre>
              {Array.isArray(selected.attachments) && selected.attachments.length > 0 ? (
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Attachments
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {selected.attachments.map((att: any, idx: number) => (
                      <div
                        key={idx}
                        className="inline-flex items-center gap-1.5 rounded-md border bg-background px-2.5 py-1.5 text-xs"
                      >
                        <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                        <span>{att.fileName}</span>
                        <span className="text-muted-foreground">
                          ({Math.round((Number(att.size) || 0) / 1024)} KB)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>

          {selected.status === "ORDER_CREATED" && selected.order ? (
            <Card>
              <CardContent className="p-4 flex items-center justify-between gap-2">
                <span className="text-sm">
                  Linked order: <strong>{selected.order.order_number}</strong> ({selected.order.status})
                </span>
                <Button size="sm" asChild>
                  <Link href={`/crm/orders/${selected.order.id}`}>Open order</Link>
                </Button>
              </CardContent>
            </Card>
          ) : selected.status === "PENDING_REVIEW" ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Confirm &amp; Create Order</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>PO / Order Number *</Label>
                    <Input value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} disabled={busy} />
                  </div>
                  <div className="space-y-1">
                    <Label>Customer Name</Label>
                    <Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} disabled={busy} />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label>Product Name *</Label>
                    <Input value={productName} onChange={(e) => setProductName(e.target.value)} disabled={busy} />
                  </div>
                  <div className="space-y-1">
                    <Label>Quantity *</Label>
                    <Input type="number" min="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} disabled={busy} />
                  </div>
                  <div className="space-y-1">
                    <Label>Unit</Label>
                    <Input value={unit} onChange={(e) => setUnit(e.target.value)} disabled={busy} />
                  </div>
                  <div className="space-y-1">
                    <Label>Rate (internal only)</Label>
                    <Input value={rate} onChange={(e) => setRate(e.target.value)} placeholder="e.g. 42.50" disabled={busy} />
                  </div>
                  <div className="space-y-1">
                    <Label>Expected Delivery Date</Label>
                    <Input type="date" value={dispatchDate} onChange={(e) => setDispatchDate(e.target.value)} disabled={busy} />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>Notes</Label>
                  <Textarea rows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} disabled={busy} />
                </div>
                <div className="flex flex-wrap gap-2 pt-2">
                  <Button disabled={busy} onClick={() => submitOrder(false)}>
                    Create Draft Order
                  </Button>
                  <Button
                    className="bg-emerald-600 text-white hover:bg-emerald-700"
                    disabled={busy}
                    onClick={() => submitOrder(true)}
                  >
                    Create &amp; Confirm Order (Start Tasks)
                  </Button>
                  <Button variant="outline" disabled={busy} onClick={reject}>
                    Reject
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
