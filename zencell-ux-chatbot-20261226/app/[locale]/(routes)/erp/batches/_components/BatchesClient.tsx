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
  createBatch,
  createMaterialRequisition,
  createStageConfig,
  issueMaterialLot,
  reconcileMaterialIssueLine,
  recordInProcessCheck,
  reviewMaterialRequisition,
  updateBatchProgress,
} from "@/actions/erp/batches";

const EXISTING_STAGES = [
  "ORDER_CONFIRMED",
  "RM_PROCUREMENT",
  "RM_READY",
  "PM_PROCUREMENT",
  "PM_READY",
  "MANUFACTURING",
  "QC",
  "QA_RELEASE",
  "PACKING",
  "FINISHED_GOODS",
  "DISPATCH",
  "DELIVERED",
] as const;

const HELP_GUIDE = {
  title: "Material Issue & Batch Manufacturing",
  purpose:
    "Issue QC-approved unexpired material lots against approved requisitions, track consumption/returns/wastage with variance reconciliation, execute manufacturing batches (sales order or internal), and log in-process checks.",
  whoUsesIt: "Production supervisors, operators, RM/PM storekeepers, and authorized reviewers.",
  requiredInfo: [
    "Globally unique batch number (duplicate batch numbers are rejected)",
    "Approved lot selection for every issue (expired, HOLD, REJECTED, and QC_PENDING lots are blocked)",
    "Reconciliation values: consumed + returned + wastage = issued, OR variance reason + reviewer approval",
  ],
  statuses: [
    { status: "PARTIALLY_ISSUED", meaning: "Some requested material has been issued; balance remains open." },
    { status: "RECONCILED", meaning: "Material balance accounted for or variance explained & approved." },
    { status: "IN_PROGRESS", meaning: "Batch manufacturing is active on the shop floor." },
  ],
  nextStep: "Proceed to QC/QA inspection and batch disposition (Phase 8).",
  receivingModule: "Quality Control & Assurance (Phase 8).",
};

export function BatchesClient({
  batches,
  mrs,
  stageConfigs,
  productionOrders,
  products,
  formulations,
  materials,
  lots,
  staff,
  orders,
}: {
  batches: any[];
  mrs: any[];
  stageConfigs: any[];
  productionOrders: any[];
  products: Array<{ id: string; name: string; sku: string | null; dosage_form: string | null }>;
  formulations: Array<{ id: string; productId: string; versionNumber: number }>;
  materials: Array<{ id: string; code: string; name: string; kind: string; uomId: string; uom: { code: string } }>;
  lots: Array<{ id: string; materialId: string; materialCode: string; uomCode: string; internalLotNumber: string; qcStatus: string; expiryDate: string | null; onHand: number; available: number }>;
  staff: Array<{ id: string; name: string | null; email: string; department: string | null }>;
  orders: Array<{ id: string; order_number: string }>;
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);

  // Batch create dialog
  const [batchOpen, setBatchOpen] = React.useState(false);
  const [bNumber, setBNumber] = React.useState("");
  const [bOrderId, setBOrderId] = React.useState("");
  const [bProdOrderId, setBProdOrderId] = React.useState("");
  const [bProductId, setBProductId] = React.useState("");
  const [bFormulaId, setBFormulaId] = React.useState("");
  const [bPlannedQty, setBPlannedQty] = React.useState("");
  const [bOperatorId, setBOperatorId] = React.useState("");
  const [bErr, setBErr] = React.useState<string | null>(null);

  // Batch update dialog
  const [editBatch, setEditBatch] = React.useState<any | null>(null);
  const [uStatus, setUStatus] = React.useState("IN_PROGRESS");
  const [uProduced, setUProduced] = React.useState("");
  const [uDeviations, setUDeviations] = React.useState("");
  const [uErr, setUErr] = React.useState<string | null>(null);

  // MR create dialog
  const [mrOpen, setMrOpen] = React.useState(false);
  const [mrProdOrderId, setMrProdOrderId] = React.useState("");
  const [mrBatchId, setMrBatchId] = React.useState("");
  const [mrMatId, setMrMatId] = React.useState("");
  const [mrQty, setMrQty] = React.useState("");
  const [mrErr, setMrErr] = React.useState<string | null>(null);

  // Issue dialog
  const [issueCtx, setIssueCtx] = React.useState<{ mr: any; line: any } | null>(null);
  const [issLotId, setIssLotId] = React.useState("");
  const [issQty, setIssQty] = React.useState("");
  const [issErr, setIssErr] = React.useState<string | null>(null);

  // Reconcile dialog
  const [recLine, setRecLine] = React.useState<any | null>(null);
  const [recConsumed, setRecConsumed] = React.useState("");
  const [recReturned, setRecReturned] = React.useState("0");
  const [recWastage, setRecWastage] = React.useState("0");
  const [recReason, setRecReason] = React.useState("");
  const [recApprove, setRecApprove] = React.useState(false);
  const [recErr, setRecErr] = React.useState<string | null>(null);

  // IPC Check dialog
  const [ipcStage, setIpcStage] = React.useState<any | null>(null);
  const [ipcParam, setIpcParam] = React.useState("");
  const [ipcTarget, setIpcTarget] = React.useState("");
  const [ipcActual, setIpcActual] = React.useState("");
  const [ipcStatus, setIpcStatus] = React.useState<"PENDING" | "PASS" | "FAIL">("PENDING");
  const [ipcErr, setIpcErr] = React.useState<string | null>(null);

  // Stage config dialog
  const [cfgOpen, setCfgOpen] = React.useState(false);
  const [cfgDosage, setCfgDosage] = React.useState("");
  const [cfgStage, setCfgStage] = React.useState<(typeof EXISTING_STAGES)[number]>("MANUFACTURING");
  const [cfgLabel, setCfgLabel] = React.useState("");
  const [cfgPrompt, setCfgPrompt] = React.useState("");
  const [cfgErr, setCfgErr] = React.useState<string | null>(null);

  async function handleCreateBatch(e: React.FormEvent) {
    e.preventDefault();
    setBErr(null);
    setBusy(true);
    try {
      const res = await createBatch({
        batchNumber: bNumber,
        orderId: bOrderId || undefined,
        productionOrderId: bProdOrderId || undefined,
        productId: bProductId || undefined,
        formulationId: bFormulaId || undefined,
        plannedQty: bPlannedQty ? Number(bPlannedQty) : undefined,
        operatorId: bOperatorId || undefined,
      });
      if (!res.ok) {
        setBErr(res.error);
        return;
      }
      toast.success(`Batch ${res.batchNumber} created.`);
      setBatchOpen(false);
      setBNumber("");
      setBPlannedQty("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateBatch(e: React.FormEvent) {
    e.preventDefault();
    if (!editBatch) return;
    setUErr(null);
    setBusy(true);
    try {
      const res = await updateBatchProgress({
        batchId: editBatch.id,
        status: uStatus as any,
        producedQty: uProduced === "" ? undefined : Number(uProduced),
        deviationsNote: uDeviations || undefined,
      });
      if (!res.ok) {
        setUErr(res.error);
        return;
      }
      toast.success(`Batch updated${res.yieldPct != null ? ` (Yield: ${res.yieldPct}%)` : ""}.`);
      setEditBatch(null);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateMr(e: React.FormEvent) {
    e.preventDefault();
    setMrErr(null);
    const mat = materials.find((m) => m.id === mrMatId);
    if (!mat) {
      setMrErr("Select a material.");
      return;
    }
    setBusy(true);
    try {
      const res = await createMaterialRequisition({
        productionOrderId: mrProdOrderId || undefined,
        batchId: mrBatchId || undefined,
        lines: [{ materialId: mat.id, requestedQty: Number(mrQty), uomId: mat.uomId }],
      });
      if (!res.ok) {
        setMrErr(res.error);
        return;
      }
      toast.success(`Requisition ${res.mrNumber} submitted.`);
      setMrOpen(false);
      setMrMatId("");
      setMrQty("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleReviewMr(mrId: string, decision: "APPROVE" | "REJECT") {
    let notes: string | undefined;
    if (decision === "REJECT") {
      const input = window.prompt("Rejection reason:");
      if (!input?.trim()) return;
      notes = input.trim();
    }
    const res = await reviewMaterialRequisition({ mrId, decision, notes });
    if (!res.ok) return toast.error(res.error);
    toast.success(`Requisition ${decision === "APPROVE" ? "approved" : "rejected"}.`);
    router.refresh();
  }

  async function handleIssueLot(e: React.FormEvent) {
    e.preventDefault();
    if (!issueCtx) return;
    setIssErr(null);
    setBusy(true);
    try {
      const res = await issueMaterialLot({
        mrId: issueCtx.mr.id,
        mrLineId: issueCtx.line.id,
        lotId: issLotId,
        issueQty: Number(issQty),
      });
      if (!res.ok) {
        setIssErr(res.error);
        return;
      }
      toast.success("Material lot issued.");
      setIssueCtx(null);
      setIssLotId("");
      setIssQty("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleReconcile(e: React.FormEvent) {
    e.preventDefault();
    if (!recLine) return;
    setRecErr(null);
    setBusy(true);
    try {
      const res = await reconcileMaterialIssueLine({
        issueLineId: recLine.id,
        consumedQty: Number(recConsumed),
        returnedQty: Number(recReturned || 0),
        wastageQty: Number(recWastage || 0),
        varianceReason: recReason || undefined,
        approveVariance: recApprove,
      });
      if (!res.ok) {
        setRecErr(res.error);
        return;
      }
      toast.success(
        res.balanced ? "Reconciled (balanced)." : `Reconciled with approved variance (${res.varianceQty}).`
      );
      setRecLine(null);
      setRecReason("");
      setRecApprove(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveIpc(e: React.FormEvent) {
    e.preventDefault();
    if (!ipcStage) return;
    setIpcErr(null);
    setBusy(true);
    try {
      const res = await recordInProcessCheck({
        stageProgressId: ipcStage.id,
        parameter: ipcParam,
        targetNote: ipcTarget || undefined,
        actualValue: ipcActual || undefined,
        status: ipcStatus,
      });
      if (!res.ok) {
        setIpcErr(res.error);
        return;
      }
      toast.success("In-process check recorded.");
      setIpcStage(null);
      setIpcParam("");
      setIpcTarget("");
      setIpcActual("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateConfig(e: React.FormEvent) {
    e.preventDefault();
    setCfgErr(null);
    setBusy(true);
    try {
      const res = await createStageConfig({
        dosageForm: cfgDosage || undefined,
        stage: cfgStage,
        label: cfgLabel,
        checkPrompt: cfgPrompt || undefined,
      });
      if (!res.ok) {
        setCfgErr(res.error);
        return;
      }
      toast.success("Stage configuration added.");
      setCfgOpen(false);
      setCfgDosage("");
      setCfgLabel("");
      setCfgPrompt("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => setBatchOpen(true)}>New Batch</Button>
          <Button size="sm" variant="outline" onClick={() => setMrOpen(true)}>New Material Requisition</Button>
          <Button size="sm" variant="secondary" onClick={() => setCfgOpen(true)}>Add Stage Config</Button>
        </div>
        <HelpDrawer guide={HELP_GUIDE} />
      </div>

      <Tabs defaultValue="batches">
        <TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
          <TabsTrigger value="batches">Batches ({batches.length})</TabsTrigger>
          <TabsTrigger value="mrs">Requisitions &amp; Issues ({mrs.length})</TabsTrigger>
          <TabsTrigger value="configs">Stage Configs ({stageConfigs.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="batches" className="mt-4 space-y-3">
          {batches.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No manufacturing batches yet.
            </div>
          ) : (
            batches.map((b) => (
              <div key={b.id} className="rounded-lg border bg-card p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{b.batch_number}</span>
                      <StatusBadge status={b.status} />
                      <span className="rounded bg-muted px-2 py-0.5 text-xs">
                        {b.order ? `SO: ${b.order.order_number}` : "Internal Batch"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {b.product?.name ?? "—"}
                      {b.formulaVersion ? ` · Formula v${b.formulaVersion}` : ""}
                      {b.planned_qty != null ? ` · Planned: ${b.planned_qty}` : ""}
                      {b.produced_qty != null ? ` · Produced: ${b.produced_qty}` : ""}
                      {b.actualYieldPct != null ? ` · Yield: ${b.actualYieldPct}%` : ""}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditBatch(b);
                      setUStatus(b.status);
                      setUProduced(b.produced_qty != null ? String(b.produced_qty) : "");
                      setUDeviations(b.deviationsNote || "");
                      setUErr(null);
                    }}
                  >
                    Update Progress
                  </Button>
                </div>

                {b.stage_progress?.length > 0 ? (
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    {b.stage_progress.map((sp: any) => (
                      <div key={sp.id} className="rounded border p-2 text-xs space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-medium">{sp.stage}</span>
                          <StatusBadge status={sp.status} />
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          Checks: {sp.inProcessChecks?.length ?? 0}
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs"
                          onClick={() => {
                            setIpcStage(sp);
                            setIpcErr(null);
                          }}
                        >
                          + In-Process Check
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ))
          )}
        </TabsContent>

        <TabsContent value="mrs" className="mt-4 space-y-3">
          {mrs.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No material requisitions yet.
            </div>
          ) : (
            mrs.map((mr) => (
              <div key={mr.id} className="rounded-lg border bg-card p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{mr.mrNumber}</span>
                    <StatusBadge status={mr.status} />
                    {mr.batch ? <span className="text-xs text-muted-foreground">Batch: {mr.batch.batch_number}</span> : null}
                  </div>
                  {(mr.status === "SUBMITTED" || mr.status === "DRAFT") ? (
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => handleReviewMr(mr.id, "APPROVE")}>Approve</Button>
                      <Button size="sm" variant="outline" onClick={() => handleReviewMr(mr.id, "REJECT")}>Reject</Button>
                    </div>
                  ) : null}
                </div>

                {mr.lines.map((line: any) => (
                  <div key={line.id} className="rounded border p-3 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-medium">{line.material.code}</span> — {line.material.name} ({line.issuedQty} / {line.requestedQty} {line.uom.code} issued)
                      </div>
                      {["APPROVED", "PARTIALLY_ISSUED"].includes(mr.status) ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setIssueCtx({ mr, line });
                            setIssErr(null);
                          }}
                        >
                          Issue Lot
                        </Button>
                      ) : null}
                    </div>
                    {line.issueLines?.map((il: any) => (
                      <div key={il.id} className="flex flex-wrap items-center justify-between gap-2 border-t pt-1.5">
                        <span>
                          Lot <strong>{il.lot.internalLotNumber}</strong> — Issued: {il.issuedQty} · Consumed: {il.consumedQty} · Returned: {il.returnedQty} · Wastage: {il.wastageQty}
                          {il.reconciled ? ` · Reconciled (Var: ${il.varianceQty})` : ""}
                        </span>
                        {!il.reconciled ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-xs"
                            onClick={() => {
                              setRecLine(il);
                              setRecConsumed(String(il.issuedQty));
                              setRecReturned("0");
                              setRecWastage("0");
                              setRecErr(null);
                            }}
                          >
                            Reconcile
                          </Button>
                        ) : (
                          <StatusBadge status="COMPLETED" label="Reconciled" />
                        )}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            ))
          )}
        </TabsContent>

        <TabsContent value="configs" className="mt-4">
          {stageConfigs.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No custom stage configs defined. New batches use standard Manufacturing → QC → QA Release → Packing stages.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full min-w-[560px] text-left text-xs">
                <thead className="bg-muted/40 uppercase text-muted-foreground">
                  <tr>
                    <th className="p-2.5">Scope</th>
                    <th className="p-2.5">Stage</th>
                    <th className="p-2.5">Label</th>
                    <th className="p-2.5">Check prompt</th>
                  </tr>
                </thead>
                <tbody>
                  {stageConfigs.map((c) => (
                    <tr key={c.id} className="border-t">
                      <td className="p-2.5">{c.product?.name ?? c.dosageForm ?? "Default"}</td>
                      <td className="p-2.5">{c.stage}</td>
                      <td className="p-2.5 font-medium">{c.label}</td>
                      <td className="p-2.5 text-muted-foreground">{c.checkPrompt || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* New Batch Dialog */}
      <Dialog open={batchOpen} onOpenChange={setBatchOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New Manufacturing Batch</DialogTitle>
            <DialogDescription>Batch number must be globally unique. Sales order is optional for internal production.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateBatch} className="space-y-3">
            {bErr ? <p className="rounded border border-red-200 bg-red-50 p-2 text-xs text-red-900">{bErr}</p> : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="b-num">Batch number</Label>
                <Input id="b-num" value={bNumber} onChange={(e) => setBNumber(e.target.value)} required />
              </div>
              <div className="space-y-1">
                <Label htmlFor="b-qty">Planned qty</Label>
                <Input id="b-qty" type="number" step="any" min="0.001" value={bPlannedQty} onChange={(e) => setBPlannedQty(e.target.value)} />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="b-so">Sales order (optional)</Label>
                <select id="b-so" value={bOrderId} onChange={(e) => setBOrderId(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
                  <option value="">Internal (no SO)</option>
                  {orders.map((o) => <option key={o.id} value={o.id}>{o.order_number}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="b-po">Production order (optional)</Label>
                <select id="b-po" value={bProdOrderId} onChange={(e) => setBProdOrderId(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
                  <option value="">None</option>
                  {productionOrders.map((po) => <option key={po.id} value={po.id}>{po.productionOrderNumber}</option>)}
                </select>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="b-prod">Product</Label>
                <select id="b-prod" value={bProductId} onChange={(e) => setBProductId(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
                  <option value="">Select product...</option>
                  {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="b-form">Approved formula</Label>
                <select id="b-form" value={bFormulaId} onChange={(e) => setBFormulaId(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
                  <option value="">None</option>
                  {formulations
                    .filter((f) => !bProductId || f.productId === bProductId)
                    .map((f) => <option key={f.id} value={f.id}>Version {f.versionNumber}</option>)}
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="b-op">Operator</Label>
              <select id="b-op" value={bOperatorId} onChange={(e) => setBOperatorId(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
                <option value="">Unassigned</option>
                {staff.map((u) => <option key={u.id} value={u.id}>{u.name || u.email}</option>)}
              </select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setBatchOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? "Creating..." : "Create Batch"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Update Batch Progress */}
      <Dialog open={Boolean(editBatch)} onOpenChange={(o) => !o && setEditBatch(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Update Batch {editBatch?.batch_number}</DialogTitle>
            <DialogDescription>Yield % calculates automatically from planned vs produced quantity.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdateBatch} className="space-y-3">
            {uErr ? <p className="rounded border border-red-200 bg-red-50 p-2 text-xs text-red-900">{uErr}</p> : null}
            <div className="space-y-1">
              <Label htmlFor="u-status">Status</Label>
              <select id="u-status" value={uStatus} onChange={(e) => setUStatus(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
                <option value="PLANNED">PLANNED</option>
                <option value="IN_PROGRESS">IN_PROGRESS</option>
                <option value="COMPLETED">COMPLETED</option>
                <option value="ON_HOLD">ON_HOLD</option>
                <option value="CANCELLED">CANCELLED</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="u-prod">Actual produced qty</Label>
              <Input id="u-prod" type="number" step="any" min="0" value={uProduced} onChange={(e) => setUProduced(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="u-dev">Deviations note</Label>
              <Textarea id="u-dev" rows={2} value={uDeviations} onChange={(e) => setUDeviations(e.target.value)} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditBatch(null)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? "Saving..." : "Save"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* New MR Dialog */}
      <Dialog open={mrOpen} onOpenChange={setMrOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New Material Requisition</DialogTitle>
            <DialogDescription>Request RM/PM material for a production order or batch.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateMr} className="space-y-3">
            {mrErr ? <p className="rounded border border-red-200 bg-red-50 p-2 text-xs text-red-900">{mrErr}</p> : null}
            <div className="space-y-1">
              <Label htmlFor="mr-batch">Batch (optional)</Label>
              <select id="mr-batch" value={mrBatchId} onChange={(e) => setMrBatchId(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
                <option value="">None</option>
                {batches.map((b) => <option key={b.id} value={b.id}>{b.batch_number}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="mr-po">Production order (optional)</Label>
              <select id="mr-po" value={mrProdOrderId} onChange={(e) => setMrProdOrderId(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
                <option value="">None</option>
                {productionOrders.map((po) => <option key={po.id} value={po.id}>{po.productionOrderNumber}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="mr-mat">Material</Label>
              <select id="mr-mat" value={mrMatId} onChange={(e) => setMrMatId(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
                <option value="">Select material...</option>
                {materials.map((m) => <option key={m.id} value={m.id}>{m.code} — {m.name} ({m.uom.code})</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="mr-qty">Requested qty</Label>
              <Input id="mr-qty" type="number" step="any" min="0.0001" value={mrQty} onChange={(e) => setMrQty(e.target.value)} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setMrOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? "Submitting..." : "Submit MR"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Issue Lot Dialog */}
      <Dialog open={Boolean(issueCtx)} onOpenChange={(o) => !o && setIssueCtx(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Issue Lot — {issueCtx?.line?.material?.code}</DialogTitle>
            <DialogDescription>Expired, HOLD, REJECTED, and QC_PENDING lots are strictly blocked on the server.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleIssueLot} className="space-y-3">
            {issErr ? <p className="rounded border border-red-200 bg-red-50 p-2 text-xs text-red-900">{issErr}</p> : null}
            <div className="space-y-1">
              <Label htmlFor="iss-lot">Lot</Label>
              <select id="iss-lot" value={issLotId} onChange={(e) => setIssLotId(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
                <option value="">Select lot...</option>
                {lots
                  .filter((l) => l.materialId === issueCtx?.line?.materialId)
                  .map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.internalLotNumber} [{l.qcStatus}] — OnHand: {l.onHand} {l.uomCode}
                    </option>
                  ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="iss-qty">Issue qty (partial allowed)</Label>
              <Input id="iss-qty" type="number" step="any" min="0.0001" value={issQty} onChange={(e) => setIssQty(e.target.value)} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIssueCtx(null)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? "Issuing..." : "Issue Lot"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reconcile Dialog */}
      <Dialog open={Boolean(recLine)} onOpenChange={(o) => !o && setRecLine(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reconcile Lot {recLine?.lot?.internalLotNumber}</DialogTitle>
            <DialogDescription>Issued: {recLine?.issuedQty}. Must satisfy consumed + returned + wastage = issued, or include reason &amp; approval.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleReconcile} className="space-y-3">
            {recErr ? <p className="rounded border border-red-200 bg-red-50 p-2 text-xs text-red-900">{recErr}</p> : null}
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="rc-c">Consumed</Label>
                <Input id="rc-c" type="number" step="any" min="0" value={recConsumed} onChange={(e) => setRecConsumed(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="rc-r">Returned</Label>
                <Input id="rc-r" type="number" step="any" min="0" value={recReturned} onChange={(e) => setRecReturned(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="rc-w">Wastage</Label>
                <Input id="rc-w" type="number" step="any" min="0" value={recWastage} onChange={(e) => setRecWastage(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="rc-res">Reason / remarks (required if variance)</Label>
              <Textarea id="rc-res" rows={2} value={recReason} onChange={(e) => setRecReason(e.target.value)} />
            </div>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={recApprove} onChange={(e) => setRecApprove(e.target.checked)} />
              Approve variance (requires authorized production approver)
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRecLine(null)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? "Saving..." : "Reconcile"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* IPC Check Dialog */}
      <Dialog open={Boolean(ipcStage)} onOpenChange={(o) => !o && setIpcStage(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>In-Process Check — {ipcStage?.stage}</DialogTitle>
            <DialogDescription>Record staff-entered parameters and actual readings (no limits are auto-invented).</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveIpc} className="space-y-3">
            {ipcErr ? <p className="rounded border border-red-200 bg-red-50 p-2 text-xs text-red-900">{ipcErr}</p> : null}
            <div className="space-y-1">
              <Label htmlFor="ipc-p">Parameter</Label>
              <Input id="ipc-p" value={ipcParam} onChange={(e) => setIpcParam(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label htmlFor="ipc-t">Spec / target note</Label>
              <Input id="ipc-t" value={ipcTarget} onChange={(e) => setIpcTarget(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="ipc-a">Actual value</Label>
              <Input id="ipc-a" value={ipcActual} onChange={(e) => setIpcActual(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="ipc-s">Result</Label>
              <select id="ipc-s" value={ipcStatus} onChange={(e) => setIpcStatus(e.target.value as any)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
                <option value="PENDING">PENDING</option>
                <option value="PASS">PASS</option>
                <option value="FAIL">FAIL</option>
              </select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIpcStage(null)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? "Saving..." : "Record Check"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Stage Config Dialog */}
      <Dialog open={cfgOpen} onOpenChange={setCfgOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Configurable Stage</DialogTitle>
            <DialogDescription>Maps to existing manufacturing stage enum values without renaming them.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateConfig} className="space-y-3">
            {cfgErr ? <p className="rounded border border-red-200 bg-red-50 p-2 text-xs text-red-900">{cfgErr}</p> : null}
            <div className="space-y-1">
              <Label htmlFor="cf-d">Dosage form (optional)</Label>
              <Input id="cf-d" value={cfgDosage} onChange={(e) => setCfgDosage(e.target.value)} placeholder="e.g. Tablet, Capsule" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="cf-s">Existing stage enum</Label>
              <select id="cf-s" value={cfgStage} onChange={(e) => setCfgStage(e.target.value as any)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
                {EXISTING_STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="cf-l">Stage label</Label>
              <Input id="cf-l" value={cfgLabel} onChange={(e) => setCfgLabel(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label htmlFor="cf-p">In-process check prompt</Label>
              <Textarea id="cf-p" rows={2} value={cfgPrompt} onChange={(e) => setCfgPrompt(e.target.value)} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCfgOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? "Saving..." : "Save Config"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
