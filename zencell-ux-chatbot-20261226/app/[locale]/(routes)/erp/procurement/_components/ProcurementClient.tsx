"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
  createGoodsReceipt,
  createPurchaseOrder,
  createPurchaseRequisition,
  reviewIncomingLotQc,
  reviewPurchaseRequisition,
  updatePurchaseOrderStatus,
} from "@/actions/erp/procurement";

const HELP_GUIDE = {
  title: "Procurement & Incoming QC",
  purpose:
    "Manage RM/PM buying from Purchase Requisition through approved Purchase Orders, partial Goods Receipts (GRN), and strict QC-department release before stock becomes available.",
  whoUsesIt: "RM/PM Store, Procurement, Managers (approvals), Accounts, and QC department.",
  requiredInfo: [
    "Material code, required quantity, and unit of measure",
    "Supplier, unit rate, tax %, and expected delivery date for POs",
    "Internal lot number, supplier lot number, and expiry date on GRN",
    "Mandatory remarks for Incoming QC decisions (APPROVED / REJECTED / HOLD)",
  ],
  statuses: [
    { status: "QC_PENDING", meaning: "Received via GRN, NOT available for planning or issue." },
    { status: "APPROVED", meaning: "Cleared by QC department; eligible for FEFO reservation." },
    { status: "PARTIALLY_RECEIVED", meaning: "One or more partial GRNs recorded; balance still open." },
    { status: "REJECTED", meaning: "Failed QC; blocked from production and available stock." },
  ],
  nextStep: "Approved lots automatically appear as available stock in Production Planning.",
  receivingModule: "Material Stock & Lots and Production Planning.",
};

export function ProcurementClient({
  prs,
  pos,
  grns,
  qcLots,
  suppliers,
  materials,
  uoms,
  plans,
}: {
  prs: any[];
  pos: any[];
  grns: any[];
  qcLots: any[];
  suppliers: Array<{ id: string; code: string; name: string }>;
  materials: Array<{ id: string; code: string; name: string; kind: string; uomId: string; uom: { code: string } }>;
  uoms: Array<{ id: string; code: string; name: string; dimension: string }>;
  plans: Array<{ id: string; planNumber: string }>;
}) {
  const router = useRouter();

  // PR dialog
  const [prOpen, setPrOpen] = React.useState(false);
  const [prPlanId, setPrPlanId] = React.useState("");
  const [prMatId, setPrMatId] = React.useState("");
  const [prQty, setPrQty] = React.useState("");
  const [prNotes, setPrNotes] = React.useState("");
  const [prErr, setPrErr] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  // PO dialog
  const [poOpen, setPoOpen] = React.useState(false);
  const [poSourcePrId, setPoSourcePrId] = React.useState("");
  const [poSupplierId, setPoSupplierId] = React.useState("");
  const [poSupplierRef, setPoSupplierRef] = React.useState("");
  const [poMatId, setPoMatId] = React.useState("");
  const [poQty, setPoQty] = React.useState("");
  const [poRate, setPoRate] = React.useState("");
  const [poTax, setPoTax] = React.useState("18");
  const [poExpectedDate, setPoExpectedDate] = React.useState("");
  const [poErr, setPoErr] = React.useState<string | null>(null);

  // GRN dialog
  const [grnPo, setGrnPo] = React.useState<any | null>(null);
  const [grnChallan, setGrnChallan] = React.useState("");
  const [grnLineId, setGrnLineId] = React.useState("");
  const [grnQty, setGrnQty] = React.useState("");
  const [grnLotNo, setGrnLotNo] = React.useState("");
  const [grnSupLot, setGrnSupLot] = React.useState("");
  const [grnExpiry, setGrnExpiry] = React.useState("");
  const [grnCoa, setGrnCoa] = React.useState("");
  const [grnErr, setGrnErr] = React.useState<string | null>(null);

  // QC review dialog
  const [qcLot, setQcLot] = React.useState<any | null>(null);
  const [qcDecision, setQcDecision] = React.useState<"APPROVED" | "REJECTED" | "HOLD">("APPROVED");
  const [qcCoa, setQcCoa] = React.useState("");
  const [qcRemarks, setQcRemarks] = React.useState("");
  const [qcErr, setQcErr] = React.useState<string | null>(null);

  async function handleCreatePr(e: React.FormEvent) {
    e.preventDefault();
    setPrErr(null);
    const mat = materials.find((m) => m.id === prMatId);
    if (!mat) {
      setPrErr("Select a material.");
      return;
    }
    setBusy(true);
    try {
      const res = await createPurchaseRequisition({
        planId: prPlanId || undefined,
        notes: prNotes || undefined,
        lines: [{ materialId: mat.id, quantity: Number(prQty), uomId: mat.uomId }],
      });
      if (!res.ok) {
        setPrErr(res.error);
        return;
      }
      toast.success(`Requisition ${res.prNumber} submitted.`);
      setPrOpen(false);
      setPrMatId("");
      setPrQty("");
      setPrNotes("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleReviewPr(prId: string, decision: "APPROVE" | "REJECT") {
    let reason: string | undefined;
    if (decision === "REJECT") {
      const input = window.prompt("Enter rejection reason:");
      if (!input?.trim()) return;
      reason = input.trim();
    }
    const res = await reviewPurchaseRequisition({ prId, decision, reason });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(`Requisition ${decision === "APPROVE" ? "approved" : "rejected"}.`);
    router.refresh();
  }

  async function handleCreatePo(e: React.FormEvent) {
    e.preventDefault();
    setPoErr(null);
    const mat = materials.find((m) => m.id === poMatId);
    if (!mat || !poSupplierId) {
      setPoErr("Select supplier and material.");
      return;
    }
    setBusy(true);
    try {
      const res = await createPurchaseOrder({
        supplierId: poSupplierId,
        sourcePrId: poSourcePrId || undefined,
        supplierRef: poSupplierRef || undefined,
        expectedDeliveryDate: poExpectedDate || undefined,
        currency: "INR",
        lines: [
          {
            materialId: mat.id,
            orderedQty: Number(poQty),
            uomId: mat.uomId,
            unitRate: Number(poRate),
            taxPct: Number(poTax || 0),
          },
        ],
      });
      if (!res.ok) {
        setPoErr(res.error);
        return;
      }
      toast.success(`Purchase order ${res.poNumber} created.`);
      setPoOpen(false);
      setPoSourcePrId("");
      setPoMatId("");
      setPoQty("");
      setPoRate("");
      setPoSupplierRef("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handlePoStatus(poId: string, status: "APPROVED" | "ISSUED" | "CANCELLED") {
    const res = await updatePurchaseOrderStatus({ poId, status });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(`PO updated to ${status}.`);
    router.refresh();
  }

  async function handleCreateGrn(e: React.FormEvent) {
    e.preventDefault();
    if (!grnPo) return;
    setGrnErr(null);
    setBusy(true);
    try {
      const res = await createGoodsReceipt({
        poId: grnPo.id,
        challanNumber: grnChallan || undefined,
        lines: [
          {
            poLineId: grnLineId,
            receivedQty: Number(grnQty),
            internalLotNumber: grnLotNo,
            supplierLotNumber: grnSupLot || undefined,
            expiryDate: grnExpiry || undefined,
            coaRef: grnCoa || undefined,
          },
        ],
      });
      if (!res.ok) {
        setGrnErr(res.error);
        return;
      }
      toast.success(`GRN ${res.grnNumber} recorded. Lot created as QC_PENDING.`);
      setGrnPo(null);
      setGrnChallan("");
      setGrnQty("");
      setGrnLotNo("");
      setGrnSupLot("");
      setGrnExpiry("");
      setGrnCoa("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleQcReview(e: React.FormEvent) {
    e.preventDefault();
    if (!qcLot) return;
    setQcErr(null);
    setBusy(true);
    try {
      const res = await reviewIncomingLotQc({
        lotId: qcLot.id,
        decision: qcDecision,
        coaRef: qcCoa || undefined,
        remarks: qcRemarks,
      });
      if (!res.ok) {
        setQcErr(res.error);
        return;
      }
      toast.success(`Lot ${qcLot.internalLotNumber} marked ${qcDecision}.`);
      setQcLot(null);
      setQcRemarks("");
      setQcCoa("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => setPrOpen(true)}>
            New Requisition (PR)
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setPoSourcePrId("");
              setPoOpen(true);
            }}
          >
            New Purchase Order
          </Button>
        </div>
        <HelpDrawer guide={HELP_GUIDE} />
      </div>

      <Tabs defaultValue="prs">
        <TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
          <TabsTrigger value="prs">Requisitions ({prs.length})</TabsTrigger>
          <TabsTrigger value="pos">Purchase Orders ({pos.length})</TabsTrigger>
          <TabsTrigger value="grns">Goods Receipts ({grns.length})</TabsTrigger>
          <TabsTrigger value="qc">Incoming QC ({qcLots.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="prs" className="mt-4 space-y-3">
          {prs.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No purchase requisitions yet.
            </div>
          ) : (
            prs.map((pr) => (
              <div key={pr.id} className="rounded-lg border bg-card p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{pr.prNumber}</span>
                    <StatusBadge status={pr.status} />
                    {pr.plan ? <span className="text-xs text-muted-foreground">Plan: {pr.plan.planNumber}</span> : null}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {pr.status === "SUBMITTED" || pr.status === "DRAFT" ? (
                      <>
                        <Button size="sm" onClick={() => handleReviewPr(pr.id, "APPROVE")}>
                          Approve
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => handleReviewPr(pr.id, "REJECT")}>
                          Reject
                        </Button>
                      </>
                    ) : null}
                    {pr.status === "APPROVED" && !pr.purchaseOrder ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setPoSourcePrId(pr.id);
                          const firstLine = pr.lines?.[0];
                          if (firstLine) {
                            setPoMatId(firstLine.materialId);
                            setPoQty(String(firstLine.quantity));
                          }
                          setPoOpen(true);
                        }}
                      >
                        Convert to PO
                      </Button>
                    ) : null}
                  </div>
                </div>
                <div className="text-xs text-muted-foreground">
                  {pr.lines.map((l: any) => `${l.material.code} ${l.material.name}: ${l.quantity} ${l.uom.code}`).join(" · ")}
                </div>
              </div>
            ))
          )}
        </TabsContent>

        <TabsContent value="pos" className="mt-4 space-y-3">
          {pos.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No purchase orders yet.
            </div>
          ) : (
            pos.map((po) => (
              <div key={po.id} className="rounded-lg border bg-card p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{po.poNumber}</span>
                      <StatusBadge status={po.status} />
                      <span className="text-xs text-muted-foreground">{po.supplier.name}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Total: {po.currency} {Number(po.grandTotal).toFixed(2)} (Tax: {Number(po.taxTotal).toFixed(2)})
                      {po.supplierRef ? ` · Ref: ${po.supplierRef}` : ""}
                      {` · Delivery: ${po.deliveryStatus}`}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {po.status === "DRAFT" ? (
                      <Button size="sm" onClick={() => handlePoStatus(po.id, "APPROVED")}>
                        Approve PO
                      </Button>
                    ) : null}
                    {po.status === "APPROVED" ? (
                      <Button size="sm" variant="outline" onClick={() => handlePoStatus(po.id, "ISSUED")}>
                        Mark Issued
                      </Button>
                    ) : null}
                    {["APPROVED", "ISSUED", "PARTIALLY_RECEIVED"].includes(po.status) ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setGrnPo(po);
                          setGrnLineId(po.lines?.[0]?.id || "");
                          setGrnErr(null);
                        }}
                      >
                        Receive Goods (GRN)
                      </Button>
                    ) : null}
                  </div>
                </div>
                <div className="text-xs space-y-1">
                  {po.lines.map((l: any) => (
                    <div key={l.id} className="flex flex-wrap justify-between gap-2 border-t pt-1">
                      <span>
                        {l.material.code} — {l.material.name}
                      </span>
                      <span>
                        Received {l.receivedQty} / {l.orderedQty} {l.uom.code} @ {l.unitRate} (+{l.taxPct}% tax)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </TabsContent>

        <TabsContent value="grns" className="mt-4 space-y-3">
          {grns.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No goods receipts recorded yet.
            </div>
          ) : (
            grns.map((grn) => (
              <div key={grn.id} className="rounded-lg border bg-card p-4 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{grn.grnNumber}</span>
                  <StatusBadge status={grn.status} />
                  <span className="text-xs text-muted-foreground">
                    PO: {grn.po.poNumber} · {grn.supplier.name}
                  </span>
                </div>
                <div className="text-xs space-y-1">
                  {grn.lines.map((l: any) => (
                    <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 border-t pt-1">
                      <span>
                        {l.material.code} — Lot <strong>{l.lot.internalLotNumber}</strong>: {l.receivedQty} {l.uom.code}
                      </span>
                      <StatusBadge status={l.lot.qcStatus} />
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </TabsContent>

        <TabsContent value="qc" className="mt-4 space-y-3">
          {qcLots.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No lots waiting for incoming QC review.
            </div>
          ) : (
            qcLots.map((lot) => (
              <div
                key={lot.id}
                className="flex flex-col gap-3 rounded-lg border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{lot.internalLotNumber}</span>
                    <StatusBadge status={lot.qcStatus} />
                    <span className="text-xs text-muted-foreground">{lot.materialCode} ({lot.materialKind})</span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {lot.materialName} · Qty: {lot.receivedQty} {lot.uomCode}
                    {lot.grnNumber ? ` · ${lot.grnNumber}` : ""}
                    {lot.supplierName ? ` · ${lot.supplierName}` : ""}
                  </div>
                </div>
                <Button
                  size="sm"
                  onClick={() => {
                    setQcLot(lot);
                    setQcCoa(lot.coaRef || "");
                    setQcRemarks("");
                    setQcErr(null);
                  }}
                >
                  QC Decision
                </Button>
              </div>
            ))
          )}
        </TabsContent>
      </Tabs>

      {/* PR Dialog */}
      <Dialog open={prOpen} onOpenChange={setPrOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New Purchase Requisition</DialogTitle>
            <DialogDescription>Request RM/PM material for procurement approval.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreatePr} className="space-y-3">
            {prErr ? <p className="rounded border border-red-200 bg-red-50 p-2 text-xs text-red-900">{prErr}</p> : null}
            <div className="space-y-1">
              <Label htmlFor="pr-plan">Linked plan (optional)</Label>
              <select
                id="pr-plan"
                value={prPlanId}
                onChange={(e) => setPrPlanId(e.target.value)}
                className="h-9 w-full rounded-md border bg-background px-2 text-sm"
              >
                <option value="">None</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>{p.planNumber}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="pr-mat">Material</Label>
              <select
                id="pr-mat"
                value={prMatId}
                onChange={(e) => setPrMatId(e.target.value)}
                className="h-9 w-full rounded-md border bg-background px-2 text-sm"
              >
                <option value="">Select material...</option>
                {materials.map((m) => (
                  <option key={m.id} value={m.id}>{m.code} — {m.name} ({m.uom.code})</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="pr-qty">Quantity</Label>
              <Input id="pr-qty" type="number" step="any" min="0.0001" value={prQty} onChange={(e) => setPrQty(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="pr-notes">Notes</Label>
              <Textarea id="pr-notes" rows={2} value={prNotes} onChange={(e) => setPrNotes(e.target.value)} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPrOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? "Saving..." : "Submit PR"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* PO Dialog */}
      <Dialog open={poOpen} onOpenChange={setPoOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{poSourcePrId ? "Convert PR to Purchase Order" : "New Purchase Order"}</DialogTitle>
            <DialogDescription>Specify supplier, rate, and tax %. Totals are calculated with exact decimals.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreatePo} className="space-y-3">
            {poErr ? <p className="rounded border border-red-200 bg-red-50 p-2 text-xs text-red-900">{poErr}</p> : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="po-sup">Supplier</Label>
                <select id="po-sup" value={poSupplierId} onChange={(e) => setPoSupplierId(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
                  <option value="">Select supplier...</option>
                  {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="po-ref">Supplier ref / quote</Label>
                <Input id="po-ref" value={poSupplierRef} onChange={(e) => setPoSupplierRef(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="po-mat">Material</Label>
              <select id="po-mat" value={poMatId} onChange={(e) => setPoMatId(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
                <option value="">Select material...</option>
                {materials.map((m) => <option key={m.id} value={m.id}>{m.code} — {m.name} ({m.uom.code})</option>)}
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="po-qty">Quantity</Label>
                <Input id="po-qty" type="number" step="any" min="0.0001" value={poQty} onChange={(e) => setPoQty(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="po-rate">Unit rate</Label>
                <Input id="po-rate" type="number" step="any" min="0" value={poRate} onChange={(e) => setPoRate(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="po-tax">Tax %</Label>
                <Input id="po-tax" type="number" step="any" min="0" max="100" value={poTax} onChange={(e) => setPoTax(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="po-del">Expected delivery</Label>
              <Input id="po-del" type="date" value={poExpectedDate} onChange={(e) => setPoExpectedDate(e.target.value)} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPoOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? "Saving..." : "Create PO"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* GRN Dialog */}
      <Dialog open={Boolean(grnPo)} onOpenChange={(o) => !o && setGrnPo(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Record Goods Receipt — {grnPo?.poNumber}</DialogTitle>
            <DialogDescription>Partial receipts allowed; over-receipts are blocked. Every received lot starts as QC_PENDING.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateGrn} className="space-y-3">
            {grnErr ? <p className="rounded border border-red-200 bg-red-50 p-2 text-xs text-red-900">{grnErr}</p> : null}
            <div className="space-y-1">
              <Label htmlFor="grn-line">PO Line</Label>
              <select id="grn-line" value={grnLineId} onChange={(e) => setGrnLineId(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
                {(grnPo?.lines || []).map((l: any) => (
                  <option key={l.id} value={l.id}>
                    {l.material.code} (Pending: {Number(l.orderedQty) - Number(l.receivedQty)} {l.uom.code})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="grn-qty">Received qty</Label>
                <Input id="grn-qty" type="number" step="any" min="0.0001" value={grnQty} onChange={(e) => setGrnQty(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="grn-challan">Challan / Invoice #</Label>
                <Input id="grn-challan" value={grnChallan} onChange={(e) => setGrnChallan(e.target.value)} />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="grn-lot">Internal lot number</Label>
                <Input id="grn-lot" value={grnLotNo} onChange={(e) => setGrnLotNo(e.target.value)} required />
              </div>
              <div className="space-y-1">
                <Label htmlFor="grn-suplot">Supplier lot number</Label>
                <Input id="grn-suplot" value={grnSupLot} onChange={(e) => setGrnSupLot(e.target.value)} />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="grn-exp">Expiry date</Label>
                <Input id="grn-exp" type="date" value={grnExpiry} onChange={(e) => setGrnExpiry(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="grn-coa">CoA reference</Label>
                <Input id="grn-coa" value={grnCoa} onChange={(e) => setGrnCoa(e.target.value)} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setGrnPo(null)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? "Recording..." : "Save GRN"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Incoming QC Dialog */}
      <Dialog open={Boolean(qcLot)} onOpenChange={(o) => !o && setQcLot(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Incoming QC — {qcLot?.internalLotNumber}</DialogTitle>
            <DialogDescription>Only active QC department users can record this quality decision. No admin bypass.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleQcReview} className="space-y-3">
            {qcErr ? <p className="rounded border border-red-200 bg-red-50 p-2 text-xs text-red-900">{qcErr}</p> : null}
            <div className="space-y-1">
              <Label htmlFor="qc-dec">Decision</Label>
              <select id="qc-dec" value={qcDecision} onChange={(e) => setQcDecision(e.target.value as any)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
                <option value="APPROVED">APPROVED (release to available stock)</option>
                <option value="HOLD">HOLD (quarantine)</option>
                <option value="REJECTED">REJECTED (block from use)</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="qc-coa">CoA / test report ref</Label>
              <Input id="qc-coa" value={qcCoa} onChange={(e) => setQcCoa(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="qc-rem">Remarks (required)</Label>
              <Textarea id="qc-rem" rows={3} value={qcRemarks} onChange={(e) => setQcRemarks(e.target.value)} required />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setQcLot(null)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? "Saving..." : "Record QC Decision"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
