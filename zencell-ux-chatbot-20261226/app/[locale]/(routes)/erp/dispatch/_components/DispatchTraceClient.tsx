"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { HelpDrawer } from "@/components/shared/HelpDrawer";
import {
  createPackingBatch,
  createPartialDispatch,
  getBackwardTrace,
  getForwardTrace,
  markDispatchDelivered,
  receiveBatchToFinishedGoods,
} from "@/actions/erp/dispatch-trace";

const HELP_GUIDE = {
  title: "Packing, Finished Goods, Dispatch & Traceability",
  purpose:
    "Link packing batches and PM lots to bulk batches, admit only QA RELEASED batches into Finished Goods stock, execute partial dispatches without over-dispatching, and trace lots forward and backward.",
  whoUsesIt: "Packing/PM team, FG Store, Dispatch team, QA approvers, and Management.",
  statuses: [
    { status: "PARTIALLY_DISPATCHED", meaning: "Partial quantity shipped; balance remains on the Sales Order." },
    { status: "DISPATCHED", meaning: "Shipment left warehouse with invoice/transporter/tracking details." },
    { status: "DELIVERED", meaning: "Delivery confirmed with delivery date." },
  ],
  nextStep: "Use Traceability tab to export CSV/XLSX or print full batch history.",
  receivingModule: "Dashboards & Reports (Phase 12).",
};

export function DispatchTraceClient({
  packingBatches,
  fgStock,
  dispatches,
  batches,
  pmLots,
  orders,
}: {
  packingBatches: any[];
  fgStock: any[];
  dispatches: any[];
  batches: any[];
  pmLots: any[];
  orders: any[];
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);

  // Packing dialog
  const [pkOpen, setPkOpen] = React.useState(false);
  const [pkBatchId, setPkBatchId] = React.useState("");
  const [pkPlanned, setPkPlanned] = React.useState("");
  const [pkSize, setPkSize] = React.useState("");
  const [pkArt, setPkArt] = React.useState("");
  const [pkErr, setPkErr] = React.useState<string | null>(null);

  // Receive FG dialog
  const [fgOpen, setFgOpen] = React.useState(false);
  const [fgBatchId, setFgBatchId] = React.useState("");
  const [fgQty, setFgQty] = React.useState("");
  const [fgUnit, setFgUnit] = React.useState("PACKS");
  const [fgErr, setFgErr] = React.useState<string | null>(null);

  // Dispatch dialog
  const [dspOpen, setDspOpen] = React.useState(false);
  const [dspOrderId, setDspOrderId] = React.useState("");
  const [dspBatchId, setDspBatchId] = React.useState("");
  const [dspQty, setDspQty] = React.useState("");
  const [dspInv, setDspInv] = React.useState("");
  const [dspTrans, setDspTrans] = React.useState("");
  const [dspTrack, setDspTrack] = React.useState("");
  const [dspErr, setDspErr] = React.useState<string | null>(null);

  // Traceability state
  const [traceBatchId, setTraceBatchId] = React.useState("");
  const [backward, setBackward] = React.useState<any | null>(null);
  const [traceLotId, setTraceLotId] = React.useState("");
  const [forward, setForward] = React.useState<any | null>(null);

  async function handleCreatePacking(e: React.FormEvent) {
    e.preventDefault();
    setPkErr(null);
    setBusy(true);
    try {
      const res = await createPackingBatch({
        bulkBatchId: pkBatchId,
        plannedPacks: Number(pkPlanned),
        packSize: pkSize || undefined,
        artworkVersion: pkArt || undefined,
      });
      if (!res.ok) {
        setPkErr(res.error);
        return;
      }
      toast.success(`Packing batch ${res.packingBatchNumber} created.`);
      setPkOpen(false);
      setPkPlanned("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleReceiveFg(e: React.FormEvent) {
    e.preventDefault();
    setFgErr(null);
    setBusy(true);
    try {
      const res = await receiveBatchToFinishedGoods({
        batchId: fgBatchId,
        quantity: Number(fgQty),
        unit: fgUnit,
      });
      if (!res.ok) {
        setFgErr(res.error);
        return;
      }
      toast.success("Received into Finished Goods stock.");
      setFgOpen(false);
      setFgQty("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateDispatch(e: React.FormEvent) {
    e.preventDefault();
    setDspErr(null);
    setBusy(true);
    try {
      const res = await createPartialDispatch({
        orderId: dspOrderId,
        batchId: dspBatchId,
        quantity: Number(dspQty),
        invoiceRef: dspInv || undefined,
        transporter: dspTrans || undefined,
        trackingNumber: dspTrack || undefined,
      });
      if (!res.ok) {
        setDspErr(res.error);
        return;
      }
      toast.success(`Dispatch ${res.dispatchNumber} recorded.`);
      setDspOpen(false);
      setDspQty("");
      setDspInv("");
      setDspTrack("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleMarkDelivered(id: string) {
    const res = await markDispatchDelivered(id);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Marked delivered.");
    router.refresh();
  }

  async function runBackward() {
    if (!traceBatchId) return;
    const res = await getBackwardTrace(traceBatchId);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setBackward(res.data);
  }

  async function runForward() {
    if (!traceLotId) return;
    const res = await getForwardTrace(traceLotId);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setForward(res.data);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => setPkOpen(true)}>New Packing Batch</Button>
          <Button size="sm" variant="outline" onClick={() => setFgOpen(true)}>Receive to FG Stock</Button>
          <Button size="sm" variant="secondary" onClick={() => setDspOpen(true)}>New Dispatch</Button>
        </div>
        <HelpDrawer guide={HELP_GUIDE} />
      </div>

      <Tabs defaultValue="fg">
        <TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
          <TabsTrigger value="packing">Packing ({packingBatches.length})</TabsTrigger>
          <TabsTrigger value="fg">Finished Goods ({fgStock.length})</TabsTrigger>
          <TabsTrigger value="dispatches">Dispatches ({dispatches.length})</TabsTrigger>
          <TabsTrigger value="trace">Traceability</TabsTrigger>
        </TabsList>

        <TabsContent value="packing" className="mt-4 space-y-3">
          {packingBatches.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">No packing batches yet.</div>
          ) : (
            packingBatches.map((pb) => (
              <div key={pb.id} className="rounded-lg border bg-card p-4 space-y-1 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{pb.packingBatchNumber}</span>
                  <StatusBadge status={pb.qaStatus} />
                  <span className="text-xs text-muted-foreground">Bulk: {pb.bulkBatch.batch_number}</span>
                </div>
                <div className="text-xs text-muted-foreground">
                  Planned: {pb.plannedPacks} · Actual: {pb.actualPacks} · Pack size: {pb.packSize || "—"} · Artwork: {pb.artworkVersion || "—"}
                </div>
              </div>
            ))
          )}
        </TabsContent>

        <TabsContent value="fg" className="mt-4">
          {fgStock.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">No batches in FG ledger yet.</div>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead className="bg-muted/40 uppercase text-muted-foreground">
                  <tr>
                    <th className="p-2.5">Batch</th>
                    <th className="p-2.5">Product</th>
                    <th className="p-2.5">QA Status</th>
                    <th className="p-2.5 text-right">On Hand</th>
                    <th className="p-2.5 text-right">Allocated</th>
                    <th className="p-2.5 text-right">Available</th>
                  </tr>
                </thead>
                <tbody>
                  {fgStock.map((row) => (
                    <tr key={row.batchId} className="border-t">
                      <td className="p-2.5 font-medium">{row.batchNumber}</td>
                      <td className="p-2.5">{row.productName || "—"}</td>
                      <td className="p-2.5"><StatusBadge status={row.qaDisposition} /></td>
                      <td className="p-2.5 text-right">{row.onHand}</td>
                      <td className="p-2.5 text-right">{row.allocated}</td>
                      <td className="p-2.5 text-right font-semibold">{row.available}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>

        <TabsContent value="dispatches" className="mt-4 space-y-3">
          {dispatches.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">No dispatches recorded yet.</div>
          ) : (
            dispatches.map((d) => (
              <div key={d.id} className="flex flex-col gap-2 rounded-lg border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="text-sm space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{d.dispatch_number || d.id.slice(0, 8)}</span>
                    <StatusBadge status={d.status || "DISPATCHED"} />
                    <span className="text-xs text-muted-foreground">SO: {d.order.order_number}</span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {d.order.account?.name || "—"}
                    {d.invoice_ref ? ` · Inv: ${d.invoice_ref}` : ""}
                    {d.transporter ? ` · ${d.transporter}` : ""}
                    {d.tracking_number ? ` · Track: ${d.tracking_number}` : ""}
                  </div>
                </div>
                {d.status !== "DELIVERED" ? (
                  <Button size="sm" variant="outline" onClick={() => handleMarkDelivered(d.id)}>
                    Mark Delivered
                  </Button>
                ) : null}
              </div>
            ))
          )}
        </TabsContent>

        <TabsContent value="trace" className="mt-4 space-y-4">
          <div className="rounded-lg border bg-card p-4 space-y-3">
            <h3 className="text-sm font-semibold">Backward Trace (Batch → Materials, Supplier Lots, Receipts &amp; Dispatches)</h3>
            <div className="flex flex-wrap gap-2">
              <select value={traceBatchId} onChange={(e) => setTraceBatchId(e.target.value)} className="h-9 min-w-[220px] rounded-md border bg-background px-2 text-sm">
                <option value="">Select batch...</option>
                {batches.map((b) => <option key={b.id} value={b.id}>{b.batch_number} ({b.qaDisposition})</option>)}
              </select>
              <Button size="sm" onClick={runBackward}>Trace Backward</Button>
              {traceBatchId ? (
                <>
                  <a href={`/api/erp/traceability/export?batchId=${traceBatchId}&format=csv`} className="inline-flex h-9 items-center rounded-md border px-3 text-xs font-medium hover:bg-muted">Export CSV</a>
                  <a href={`/api/erp/traceability/export?batchId=${traceBatchId}&format=xlsx`} className="inline-flex h-9 items-center rounded-md border px-3 text-xs font-medium hover:bg-muted">Export XLSX</a>
                  <Link href={`/erp/traceability/print/${traceBatchId}`} className="inline-flex h-9 items-center rounded-md border px-3 text-xs font-medium hover:bg-muted">Printable History</Link>
                </>
              ) : null}
            </div>
            {backward ? (
              <div className="space-y-2 text-xs">
                <div className="font-medium">Materials used ({backward.materials.length})</div>
                {backward.materials.map((m: any, i: number) => (
                  <div key={i} className="rounded border p-2">
                    {m.source}: <strong>{m.materialCode}</strong> {m.materialName} · Lot: {m.internalLotNumber}
                    {m.supplierLotNumber ? ` (Supplier Lot: ${m.supplierLotNumber})` : ""}
                    {m.grnNumber ? ` · ${m.grnNumber}` : ""} · Qty: {m.qtyUsed} {m.uomCode}
                  </div>
                ))}
                <div className="font-medium pt-2">Dispatches ({backward.dispatches.length})</div>
                {backward.dispatches.map((d: any, i: number) => (
                  <div key={i} className="rounded border p-2">
                    {d.dispatchNumber} · SO: {d.orderNumber} · Customer: {d.customerName || "—"} · Qty: {d.quantity} {d.unit || ""}
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          <div className="rounded-lg border bg-card p-4 space-y-3">
            <h3 className="text-sm font-semibold">Forward Trace (Supplier Lot → Batches → Packing → Customers)</h3>
            <div className="flex flex-wrap gap-2">
              <select value={traceLotId} onChange={(e) => setTraceLotId(e.target.value)} className="h-9 min-w-[220px] rounded-md border bg-background px-2 text-sm">
                <option value="">Select material lot...</option>
                {pmLots.map((l) => <option key={l.id} value={l.id}>{l.internalLotNumber} ({l.material.code})</option>)}
              </select>
              <Button size="sm" onClick={runForward}>Trace Forward</Button>
            </div>
            {forward ? (
              <div className="space-y-2 text-xs">
                <div>Received: {forward.receivedQty} · GRN: {forward.grnNumber || "—"} · Supplier: {forward.supplierName || "—"}</div>
                {forward.batches.map((b: any, i: number) => (
                  <div key={i} className="rounded border p-2 space-y-1">
                    <div>Batch <strong>{b.batchNumber}</strong> ({b.qaDisposition}) · Issued: {b.qtyIssued} · Consumed: {b.qtyConsumed}</div>
                    {b.customers.map((c: any, j: number) => (
                      <div key={j} className="pl-3 text-muted-foreground">→ {c.customerName || "Customer"} ({c.orderNumber} / {c.dispatchNumber}): {c.quantity}</div>
                    ))}
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </TabsContent>
      </Tabs>

      {/* Packing Dialog */}
      <Dialog open={pkOpen} onOpenChange={setPkOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>New Packing Batch</DialogTitle></DialogHeader>
          <form onSubmit={handleCreatePacking} className="space-y-3">
            {pkErr ? <p className="rounded border border-red-200 bg-red-50 p-2 text-xs text-red-900">{pkErr}</p> : null}
            <div className="space-y-1">
              <Label htmlFor="pk-b">Bulk Batch</Label>
              <select id="pk-b" value={pkBatchId} onChange={(e) => setPkBatchId(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
                <option value="">Select batch...</option>
                {batches.map((b) => <option key={b.id} value={b.id}>{b.batch_number} ({b.qaDisposition})</option>)}
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1"><Label htmlFor="pk-q">Planned packs</Label><Input id="pk-q" type="number" step="any" min="0.001" value={pkPlanned} onChange={(e) => setPkPlanned(e.target.value)} required /></div>
              <div className="space-y-1"><Label htmlFor="pk-s">Pack size</Label><Input id="pk-s" value={pkSize} onChange={(e) => setPkSize(e.target.value)} /></div>
            </div>
            <div className="space-y-1"><Label htmlFor="pk-a">Artwork version</Label><Input id="pk-a" value={pkArt} onChange={(e) => setPkArt(e.target.value)} /></div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPkOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? "Saving..." : "Create Packing Batch"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Receive FG Dialog */}
      <Dialog open={fgOpen} onOpenChange={setFgOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Receive Batch to Finished Goods</DialogTitle>
            <DialogDescription>Only QA RELEASED batches are accepted on the server.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleReceiveFg} className="space-y-3">
            {fgErr ? <p className="rounded border border-red-200 bg-red-50 p-2 text-xs text-red-900">{fgErr}</p> : null}
            <div className="space-y-1">
              <Label htmlFor="fg-b">Batch</Label>
              <select id="fg-b" value={fgBatchId} onChange={(e) => setFgBatchId(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
                <option value="">Select batch...</option>
                {batches.map((b) => <option key={b.id} value={b.id}>{b.batch_number} [{b.qaDisposition}]</option>)}
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1"><Label htmlFor="fg-q">Quantity</Label><Input id="fg-q" type="number" step="any" min="0.001" value={fgQty} onChange={(e) => setFgQty(e.target.value)} required /></div>
              <div className="space-y-1"><Label htmlFor="fg-u">Unit</Label><Input id="fg-u" value={fgUnit} onChange={(e) => setFgUnit(e.target.value)} /></div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFgOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? "Saving..." : "Receive to FG"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Partial Dispatch Dialog */}
      <Dialog open={dspOpen} onOpenChange={setDspOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Record Dispatch (Partial Allowed)</DialogTitle>
            <DialogDescription>Over-dispatch and unreleased/rejected batches are strictly blocked.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateDispatch} className="space-y-3">
            {dspErr ? <p className="rounded border border-red-200 bg-red-50 p-2 text-xs text-red-900">{dspErr}</p> : null}
            <div className="space-y-1">
              <Label htmlFor="ds-o">Sales order</Label>
              <select id="ds-o" value={dspOrderId} onChange={(e) => setDspOrderId(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
                <option value="">Select order...</option>
                {orders.map((o) => <option key={o.id} value={o.id}>{o.order_number} ({o.account?.name || "—"})</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="ds-b">Released Batch</Label>
              <select id="ds-b" value={dspBatchId} onChange={(e) => setDspBatchId(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
                <option value="">Select batch...</option>
                {batches.map((b) => <option key={b.id} value={b.id}>{b.batch_number} [{b.qaDisposition}]</option>)}
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1"><Label htmlFor="ds-q">Dispatch qty</Label><Input id="ds-q" type="number" step="any" min="0.001" value={dspQty} onChange={(e) => setDspQty(e.target.value)} required /></div>
              <div className="space-y-1"><Label htmlFor="ds-i">Invoice ref</Label><Input id="ds-i" value={dspInv} onChange={(e) => setDspInv(e.target.value)} /></div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1"><Label htmlFor="ds-t">Transporter</Label><Input id="ds-t" value={dspTrans} onChange={(e) => setDspTrans(e.target.value)} /></div>
              <div className="space-y-1"><Label htmlFor="ds-k">Tracking #</Label><Input id="ds-k" value={dspTrack} onChange={(e) => setDspTrack(e.target.value)} /></div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDspOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? "Dispatching..." : "Create Dispatch"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
