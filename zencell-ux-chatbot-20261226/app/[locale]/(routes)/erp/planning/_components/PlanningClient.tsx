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
  DialogTrigger,
} from "@/components/ui/dialog";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { HelpDrawer } from "@/components/shared/HelpDrawer";
import {
  createProductionPlan,
  generateProductionOrderForPlanLine,
  getProductionPlanWithShortages,
  reserveMaterialsForPlan,
} from "@/actions/erp/planning";

type PlanSummary = {
  id: string;
  planNumber: string;
  sourceType: "SALES_ORDER" | "INTERNAL";
  status: string;
  plannedStartDate: string | null;
  plannedEndDate: string | null;
  actualStartDate: string | null;
  actualEndDate: string | null;
  reason: string | null;
  order: { id: string; order_number: string; status: string } | null;
  lines: Array<{
    id: string;
    formulaVersion: number;
    batchSize: string | number;
    batchCount: number;
    totalPlannedQty: string | number;
    product: { id: string; name: string; sku: string | null };
    uom: { code: string };
    productionOrder: { id: string; productionOrderNumber: string; status: string } | null;
  }>;
};

type ShortageDetail = {
  id: string;
  planNumber: string;
  requirements: Array<{
    id: string;
    materialCode: string;
    materialName: string;
    kind: string;
    scaledQty: number;
    wastagePct: number;
    wastageQty: number;
    requiredQty: number;
    reservedQty: number;
    uomCode: string;
    availableStock: number;
    qcPendingOnHand: number;
    holdOrRejectedOnHand: number;
    expiredOnHand: number;
    openPoQty: number;
    shortageQty: number;
    netShortageAfterOpenPo: number;
    fefoSuggestions: Array<{
      lotId: string;
      internalLotNumber: string;
      expiryDate: string | null;
      allocateQty: number;
    }>;
  }>;
};

type ProductionOrderRow = {
  id: string;
  productionOrderNumber: string;
  status: string;
  batchSize: number | string;
  batchCount: number;
  totalPlannedQty: number | string;
  plannedStartDate: string | null;
  plannedEndDate: string | null;
  actualStartDate: string | null;
  actualEndDate: string | null;
  product: { name: string; sku: string | null };
  uom: { code: string };
  order: { order_number: string } | null;
  planLine: { plan: { planNumber: string } };
};

const HELP_GUIDE = {
  title: "Production Planning & Orders",
  purpose:
    "Plan batches from confirmed sales orders or authorized internal plans using APPROVED formulations, review real shortages against unexpired QC-approved stock, reserve lots by FEFO, and generate production orders once per plan line.",
  whoUsesIt: "Production planners, managers, RM/PM store teams, and QA reviewers.",
  requiredInfo: [
    "Sales order reference (or reason for an internal plan)",
    "An APPROVED formulation version (draft/retired versions are blocked)",
    "Planned batch size and number of batches",
    "Optional schedule dates and assigned owner",
  ],
  howToCreate: [
    "Click New Production Plan.",
    "Select source type (Sales Order or Internal), choose the product's APPROVED formulation, enter batch size and batch count, then submit.",
    "Click Check Shortages / FEFO on a plan to view approved unexpired stock separately from QC-pending stock and open POs.",
    "Click Reserve FEFO Stock to hold lots, and Generate Production Order once per plan line.",
  ],
  statuses: [
    { status: "CONFIRMED", meaning: "Requirements are snapshotted onto the plan." },
    { status: "IN_PROGRESS", meaning: "Execution has started." },
    { status: "COMPLETED", meaning: "Planned batches are finished." },
  ],
  nextStep: "Create Purchase Requisitions in Procurement for any material shortages.",
  receivingModule: "Procurement & Incoming QC (then Phase 7 Material Issue & Batches).",
};

function fmtDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function PlanningClient({
  plans,
  productionOrders,
  orders,
  formulations,
  staff,
}: {
  plans: PlanSummary[];
  productionOrders: ProductionOrderRow[];
  orders: Array<{ id: string; order_number: string; status: string }>;
  formulations: Array<{
    id: string;
    versionNumber: number;
    standardBatchSize: number | string;
    product: { id: string; name: string; sku: string | null };
    uom: { id: string; code: string };
  }>;
  staff: Array<{ id: string; name: string | null; email: string; department: string | null }>;
}) {
  const router = useRouter();
  const [openCreate, setOpenCreate] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  // Form state kept intact on validation errors
  const [sourceType, setSourceType] = React.useState<"SALES_ORDER" | "INTERNAL">("SALES_ORDER");
  const [orderId, setOrderId] = React.useState("");
  const [assignedTo, setAssignedTo] = React.useState("");
  const [plannedStartDate, setPlannedStartDate] = React.useState("");
  const [plannedEndDate, setPlannedEndDate] = React.useState("");
  const [reason, setReason] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [formulationId, setFormulationId] = React.useState("");
  const [batchSize, setBatchSize] = React.useState("");
  const [batchCount, setBatchCount] = React.useState("1");

  const [selectedShortage, setSelectedShortage] = React.useState<ShortageDetail | null>(null);
  const [loadingShortageId, setLoadingShortageId] = React.useState<string | null>(null);
  const [reservingPlanId, setReservingPlanId] = React.useState<string | null>(null);
  const [generatingLineId, setGeneratingLineId] = React.useState<string | null>(null);

  const selectedFormula = formulations.find((f) => f.id === formulationId);

  async function handleCreatePlan(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!selectedFormula) {
      setFormError("Please select an APPROVED formulation.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await createProductionPlan({
        sourceType,
        orderId: sourceType === "SALES_ORDER" ? orderId : undefined,
        assignedTo: assignedTo || undefined,
        plannedStartDate: plannedStartDate || undefined,
        plannedEndDate: plannedEndDate || undefined,
        reason: reason || undefined,
        notes: notes || undefined,
        lines: [
          {
            productId: selectedFormula.product.id,
            formulationId: selectedFormula.id,
            batchSize: Number(batchSize),
            batchCount: Number(batchCount),
          },
        ],
      });
      if (!res.ok) {
        setFormError(res.error);
        toast.error(res.error);
        return;
      }
      toast.success(`Production plan ${res.planNumber} created.`);
      setOpenCreate(false);
      setOrderId("");
      setReason("");
      setNotes("");
      setFormulationId("");
      setBatchSize("");
      setBatchCount("1");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLoadShortages(planId: string) {
    setLoadingShortageId(planId);
    try {
      const res = await getProductionPlanWithShortages(planId);
      if (res.state !== "ok" || !res.data) {
        toast.error(res.error || "Unable to load shortages.");
        return;
      }
      setSelectedShortage(res.data as any);
    } finally {
      setLoadingShortageId(null);
    }
  }

  async function handleReserveFefo(planId: string) {
    setReservingPlanId(planId);
    try {
      const res = await reserveMaterialsForPlan(planId);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      if (res.shortages.length > 0) {
        toast.warning(
          `Created ${res.totalReservedCount} reservation(s). ${res.shortages.length} material(s) still short.`
        );
      } else {
        toast.success(`Reserved stock across ${res.totalReservedCount} lot entry(s).`);
      }
      await handleLoadShortages(planId);
      router.refresh();
    } finally {
      setReservingPlanId(null);
    }
  }

  async function handleGenerateOrder(planLineId: string) {
    setGeneratingLineId(planLineId);
    try {
      const res = await generateProductionOrderForPlanLine(planLineId);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      if (res.alreadyExists) {
        toast.info(`Production order ${res.productionOrderNumber} already exists for this line.`);
      } else {
        toast.success(`Generated production order ${res.productionOrderNumber}.`);
      }
      router.refresh();
    } finally {
      setGeneratingLineId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Dialog open={openCreate} onOpenChange={setOpenCreate}>
            <DialogTrigger asChild>
              <Button size="sm" className="h-9">
                New Production Plan
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
              <DialogHeader>
                <DialogTitle>New Production Plan</DialogTitle>
                <DialogDescription>
                  Snapshots scaled RM/PM requirements from an APPROVED formulation. Draft or retired formulas cannot be planned.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreatePlan} className="space-y-4">
                {formError ? (
                  <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900">
                    {formError}
                  </div>
                ) : null}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="plan-source">Source type</Label>
                    <select
                      id="plan-source"
                      value={sourceType}
                      onChange={(e) => setSourceType(e.target.value as "SALES_ORDER" | "INTERNAL")}
                      className="h-9 w-full rounded-md border bg-background px-2.5 text-sm"
                    >
                      <option value="SALES_ORDER">Sales Order</option>
                      <option value="INTERNAL">Internal Plan</option>
                    </select>
                  </div>

                  {sourceType === "SALES_ORDER" ? (
                    <div className="space-y-1.5">
                      <Label htmlFor="plan-order">Confirmed sales order</Label>
                      <select
                        id="plan-order"
                        value={orderId}
                        onChange={(e) => setOrderId(e.target.value)}
                        className="h-9 w-full rounded-md border bg-background px-2.5 text-sm"
                      >
                        <option value="">Select order...</option>
                        {orders.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.order_number} ({o.status})
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <Label htmlFor="plan-reason">Internal plan reason</Label>
                      <Input
                        id="plan-reason"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        placeholder="e.g. Stock replenishment"
                      />
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="plan-formula">APPROVED Formulation</Label>
                  <select
                    id="plan-formula"
                    value={formulationId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setFormulationId(id);
                      const f = formulations.find((x) => x.id === id);
                      if (f && !batchSize) setBatchSize(String(f.standardBatchSize));
                    }}
                    className="h-9 w-full rounded-md border bg-background px-2.5 text-sm"
                  >
                    <option value="">Select approved formula...</option>
                    {formulations.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.product.name} {f.product.sku ? `(${f.product.sku})` : ""} — v{f.versionNumber} (Std: {f.standardBatchSize} {f.uom.code})
                      </option>
                    ))}
                  </select>
                  {formulations.length === 0 ? (
                    <p className="text-xs text-amber-700">
                      No QA-approved formulations exist yet. Approve a formulation first in Formulations / BOM.
                    </p>
                  ) : null}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="plan-batch-size">
                      Batch size {selectedFormula ? `(${selectedFormula.uom.code})` : ""}
                    </Label>
                    <Input
                      id="plan-batch-size"
                      type="number"
                      step="any"
                      min="0.001"
                      value={batchSize}
                      onChange={(e) => setBatchSize(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="plan-batch-count">Number of batches</Label>
                    <Input
                      id="plan-batch-count"
                      type="number"
                      min="1"
                      step="1"
                      value={batchCount}
                      onChange={(e) => setBatchCount(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="plan-owner">Assigned to</Label>
                    <select
                      id="plan-owner"
                      value={assignedTo}
                      onChange={(e) => setAssignedTo(e.target.value)}
                      className="h-9 w-full rounded-md border bg-background px-2.5 text-sm"
                    >
                      <option value="">Unassigned</option>
                      {staff.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name || u.email} {u.department ? `(${u.department})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="plan-start">Planned start</Label>
                    <Input
                      id="plan-start"
                      type="date"
                      value={plannedStartDate}
                      onChange={(e) => setPlannedStartDate(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="plan-end">Planned end</Label>
                    <Input
                      id="plan-end"
                      type="date"
                      value={plannedEndDate}
                      onChange={(e) => setPlannedEndDate(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="plan-notes">Notes</Label>
                  <Textarea
                    id="plan-notes"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>

                <DialogFooter className="gap-2 sm:gap-0">
                  <Button type="button" variant="outline" onClick={() => setOpenCreate(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? "Creating..." : "Create Plan"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
        <HelpDrawer guide={HELP_GUIDE} />
      </div>

      <Tabs defaultValue="plans">
        <TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
          <TabsTrigger value="plans">Production Plans ({plans.length})</TabsTrigger>
          <TabsTrigger value="orders">Production Orders ({productionOrders.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="plans" className="mt-4 space-y-4">
          {plans.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No production plans created yet.
            </div>
          ) : (
            plans.map((plan) => (
              <div key={plan.id} className="rounded-lg border bg-card p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{plan.planNumber}</span>
                      <StatusBadge status={plan.status} />
                      <span className="rounded bg-muted px-2 py-0.5 text-xs">
                        {plan.sourceType === "SALES_ORDER"
                          ? `SO: ${plan.order?.order_number ?? "—"}`
                          : "Internal"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Planned: {fmtDate(plan.plannedStartDate)} – {fmtDate(plan.plannedEndDate)}
                      {plan.actualStartDate || plan.actualEndDate
                        ? ` · Actual: ${fmtDate(plan.actualStartDate)} – ${fmtDate(plan.actualEndDate)}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={loadingShortageId === plan.id}
                      onClick={() => handleLoadShortages(plan.id)}
                    >
                      {loadingShortageId === plan.id ? "Checking..." : "Shortages & FEFO"}
                    </Button>
                    <Button
                      size="sm"
                      disabled={reservingPlanId === plan.id || plan.status === "CANCELLED"}
                      onClick={() => handleReserveFefo(plan.id)}
                    >
                      {reservingPlanId === plan.id ? "Reserving..." : "Reserve FEFO"}
                    </Button>
                  </div>
                </div>

                <div className="space-y-2">
                  {plan.lines.map((line) => (
                    <div
                      key={line.id}
                      className="flex flex-col gap-2 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="text-sm">
                        <div className="font-medium">
                          {line.product.name} <span className="text-xs text-muted-foreground">(Formula v{line.formulaVersion})</span>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {line.batchCount} batch(es) × {line.batchSize} {line.uom.code} = {line.totalPlannedQty} {line.uom.code}
                        </div>
                      </div>
                      {line.productionOrder ? (
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-medium">{line.productionOrder.productionOrderNumber}</span>
                          <StatusBadge status={line.productionOrder.status} />
                        </div>
                      ) : (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={generatingLineId === line.id || plan.status === "CANCELLED"}
                          onClick={() => handleGenerateOrder(line.id)}
                        >
                          {generatingLineId === line.id ? "Generating..." : "Generate Prod. Order"}
                        </Button>
                      )}
                    </div>
                  ))}
                </div>

                {selectedShortage?.id === plan.id ? (
                  <div className="rounded-md border bg-muted/20 p-3 space-y-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Material Requirements, Unexpired Approved Stock, Shortages &amp; Open POs
                    </h4>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[700px] text-left text-xs">
                        <thead>
                          <tr className="border-b text-muted-foreground">
                            <th className="py-1.5 pr-2">Material</th>
                            <th className="py-1.5 pr-2 text-right">Required</th>
                            <th className="py-1.5 pr-2 text-right">Reserved</th>
                            <th className="py-1.5 pr-2 text-right">Avail. Approved</th>
                            <th className="py-1.5 pr-2 text-right">QC Pending</th>
                            <th className="py-1.5 pr-2 text-right">Shortage</th>
                            <th className="py-1.5 pr-2 text-right">Open PO (sep.)</th>
                            <th className="py-1.5">FEFO Lots</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedShortage.requirements.map((req) => (
                            <tr key={req.id} className="border-b last:border-0">
                              <td className="py-1.5 pr-2">
                                <span className="font-medium">{req.materialCode}</span> — {req.materialName} ({req.kind})
                              </td>
                              <td className="py-1.5 pr-2 text-right">
                                {req.requiredQty} {req.uomCode}
                              </td>
                              <td className="py-1.5 pr-2 text-right">{req.reservedQty}</td>
                              <td className="py-1.5 pr-2 text-right font-medium text-emerald-700">
                                {req.availableStock}
                              </td>
                              <td className="py-1.5 pr-2 text-right text-amber-700">
                                {req.qcPendingOnHand}
                              </td>
                              <td className={`py-1.5 pr-2 text-right font-semibold ${req.shortageQty > 0 ? "text-red-700" : ""}`}>
                                {req.shortageQty}
                              </td>
                              <td className="py-1.5 pr-2 text-right text-blue-700">{req.openPoQty}</td>
                              <td className="py-1.5 text-[11px] text-muted-foreground">
                                {req.fefoSuggestions.length > 0
                                  ? req.fefoSuggestions.map((f) => `${f.internalLotNumber}: ${f.allocateQty}`).join(", ")
                                  : "None"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : null}
              </div>
            ))
          )}
        </TabsContent>

        <TabsContent value="orders" className="mt-4">
          {productionOrders.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No production orders generated yet.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="bg-muted/40 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="p-3">Order #</th>
                    <th className="p-3">Plan / SO</th>
                    <th className="p-3">Product</th>
                    <th className="p-3 text-right">Planned Qty</th>
                    <th className="p-3">Planned Dates</th>
                    <th className="p-3">Actual Dates</th>
                    <th className="p-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {productionOrders.map((po) => (
                    <tr key={po.id} className="border-t">
                      <td className="p-3 font-medium">{po.productionOrderNumber}</td>
                      <td className="p-3 text-xs">
                        <div>{po.planLine.plan.planNumber}</div>
                        <div className="text-muted-foreground">{po.order?.order_number ?? "Internal"}</div>
                      </td>
                      <td className="p-3">{po.product.name}</td>
                      <td className="p-3 text-right">
                        {po.totalPlannedQty} {po.uom.code}
                      </td>
                      <td className="p-3 text-xs">
                        {fmtDate(po.plannedStartDate)} – {fmtDate(po.plannedEndDate)}
                      </td>
                      <td className="p-3 text-xs">
                        {fmtDate(po.actualStartDate)} – {fmtDate(po.actualEndDate)}
                      </td>
                      <td className="p-3">
                        <StatusBadge status={po.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
