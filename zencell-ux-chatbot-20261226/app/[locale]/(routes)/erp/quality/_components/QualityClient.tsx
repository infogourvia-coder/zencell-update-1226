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
  approveQualitySpec,
  closeDeviation,
  createCapa,
  createDeviation,
  createQcInspection,
  createQualitySpec,
  decideBatchQaDisposition,
  reviewQcInspection,
  updateCapaStatus,
} from "@/actions/erp/quality";

const HELP_GUIDE = {
  title: "Quality Control & Assurance",
  purpose:
    "Manage versioned specifications (entered by authorized staff), incoming/in-process/finished-product QC inspections, deviations & CAPA with closure review, and authoritative QA batch disposition.",
  whoUsesIt: "QC Analysts/Reviewers and QA Department approvers (strictly no admin/manager bypass).",
  requiredInfo: [
    "Mandatory remarks for every QC inspection review, deviation/CAPA closure, and QA disposition",
    "Named active QA department user for HOLD / RELEASED / REJECTED decisions",
    "Only RELEASED batches can enter finished goods or be dispatched — order-level qa_released cannot bypass this gate",
  ],
  statuses: [
    { status: "PENDING", meaning: "Awaiting QC/QA review; blocked from finished goods and dispatch." },
    { status: "HOLD", meaning: "Quarantined; blocked from dispatch." },
    { status: "RELEASED", meaning: "Authorized by QA department; eligible for finished goods & dispatch." },
    { status: "REJECTED", meaning: "Rejected by QA; permanently blocked from dispatch." },
  ],
  nextStep: "Released batches proceed to Packing, Finished Goods, Dispatch & Traceability (Phase 9).",
  receivingModule: "Packing, Finished Goods & Dispatch (Phase 9).",
};

export function QualityClient({
  batches,
  inspections,
  specs,
  deviations,
  products,
  materials,
  lots,
  staff,
}: {
  batches: any[];
  inspections: any[];
  specs: any[];
  deviations: any[];
  products: Array<{ id: string; name: string; sku: string | null }>;
  materials: Array<{ id: string; code: string; name: string }>;
  lots: Array<{ id: string; internalLotNumber: string; qcStatus: string; material: { code: string } }>;
  staff: Array<{ id: string; name: string | null; email: string; department: string | null }>;
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);

  // QA disposition dialog
  const [qaBatch, setQaBatch] = React.useState<any | null>(null);
  const [qaDecision, setQaDecision] = React.useState<"HOLD" | "RELEASED" | "REJECTED">("HOLD");
  const [qaRemarks, setQaRemarks] = React.useState("");
  const [qaErr, setQaErr] = React.useState<string | null>(null);

  // Spec dialog
  const [specOpen, setSpecOpen] = React.useState(false);
  const [spCode, setSpCode] = React.useState("");
  const [spTitle, setSpTitle] = React.useState("");
  const [spType, setSpType] = React.useState<"INCOMING" | "IN_PROCESS" | "FINISHED_PRODUCT">("INCOMING");
  const [spParam, setSpParam] = React.useState("");
  const [spLimit, setSpLimit] = React.useState("");
  const [spErr, setSpErr] = React.useState<string | null>(null);

  // Inspection dialog
  const [inspOpen, setInspOpen] = React.useState(false);
  const [inType, setInType] = React.useState<"INCOMING" | "IN_PROCESS" | "FINISHED_PRODUCT">("INCOMING");
  const [inSpecId, setInSpecId] = React.useState("");
  const [inLotId, setInLotId] = React.useState("");
  const [inBatchId, setInBatchId] = React.useState("");
  const [inErr, setInErr] = React.useState<string | null>(null);

  // Inspection review dialog
  const [revInsp, setRevInsp] = React.useState<any | null>(null);
  const [revStatus, setRevStatus] = React.useState<"UNDER_REVIEW" | "PASS" | "FAIL">("PASS");
  const [revRemarks, setRevRemarks] = React.useState("");
  const [revErr, setRevErr] = React.useState<string | null>(null);

  // Deviation dialog
  const [devOpen, setDevOpen] = React.useState(false);
  const [dvTitle, setDvTitle] = React.useState("");
  const [dvDesc, setDvDesc] = React.useState("");
  const [dvSev, setDvSev] = React.useState<"MINOR" | "MAJOR" | "CRITICAL">("MINOR");
  const [dvBatchId, setDvBatchId] = React.useState("");
  const [dvOwnerId, setDvOwnerId] = React.useState("");
  const [dvDue, setDvDue] = React.useState("");
  const [dvErr, setDvErr] = React.useState<string | null>(null);

  // CAPA dialog
  const [capaDevId, setCapaDevId] = React.useState<string | null>(null);
  const [cpPlan, setCpPlan] = React.useState("");
  const [cpOwnerId, setCpOwnerId] = React.useState("");
  const [cpDue, setCpDue] = React.useState("");
  const [cpErr, setCpErr] = React.useState<string | null>(null);

  async function handleQaSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!qaBatch) return;
    setQaErr(null);
    setBusy(true);
    try {
      const res = await decideBatchQaDisposition({
        batchId: qaBatch.id,
        decision: qaDecision,
        remarks: qaRemarks,
      });
      if (!res.ok) {
        setQaErr(res.error);
        return;
      }
      toast.success(`Batch ${qaBatch.batch_number} disposition set to ${qaDecision}.`);
      setQaBatch(null);
      setQaRemarks("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateSpec(e: React.FormEvent) {
    e.preventDefault();
    setSpErr(null);
    setBusy(true);
    try {
      const res = await createQualitySpec({
        code: spCode,
        title: spTitle,
        specType: spType,
        parameters: [{ parameterName: spParam, limitText: spLimit || undefined }],
      });
      if (!res.ok) {
        setSpErr(res.error);
        return;
      }
      toast.success(`Specification v${res.versionNumber} saved as DRAFT.`);
      setSpecOpen(false);
      setSpCode("");
      setSpTitle("");
      setSpParam("");
      setSpLimit("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleApproveSpec(specId: string) {
    const res = await approveQualitySpec(specId);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Specification approved and locked.");
    router.refresh();
  }

  async function handleCreateInspection(e: React.FormEvent) {
    e.preventDefault();
    setInErr(null);
    setBusy(true);
    try {
      const res = await createQcInspection({
        inspectionType: inType,
        specId: inSpecId || undefined,
        lotId: inLotId || undefined,
        batchId: inBatchId || undefined,
      });
      if (!res.ok) {
        setInErr(res.error);
        return;
      }
      toast.success(`Inspection ${res.inspectionNumber} created.`);
      setInspOpen(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleReviewInspection(e: React.FormEvent) {
    e.preventDefault();
    if (!revInsp) return;
    setRevErr(null);
    setBusy(true);
    try {
      const res = await reviewQcInspection({
        inspectionId: revInsp.id,
        status: revStatus,
        resultRemarks: revRemarks,
      });
      if (!res.ok) {
        setRevErr(res.error);
        return;
      }
      toast.success(`Inspection updated to ${revStatus}.`);
      setRevInsp(null);
      setRevRemarks("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateDev(e: React.FormEvent) {
    e.preventDefault();
    setDvErr(null);
    setBusy(true);
    try {
      const res = await createDeviation({
        title: dvTitle,
        description: dvDesc,
        severity: dvSev,
        batchId: dvBatchId || undefined,
        ownerId: dvOwnerId || undefined,
        dueDate: dvDue || undefined,
      });
      if (!res.ok) {
        setDvErr(res.error);
        return;
      }
      toast.success(`Deviation ${res.deviationNumber} logged.`);
      setDevOpen(false);
      setDvTitle("");
      setDvDesc("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleCloseDev(devId: string) {
    const remarks = window.prompt("QA closure remarks (required):");
    if (!remarks?.trim()) return;
    const res = await closeDeviation({ deviationId: devId, closureRemarks: remarks.trim() });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("Deviation closed.");
    router.refresh();
  }

  async function handleCreateCapa(e: React.FormEvent) {
    e.preventDefault();
    if (!capaDevId) return;
    setCpErr(null);
    setBusy(true);
    try {
      const res = await createCapa({
        deviationId: capaDevId,
        actionPlan: cpPlan,
        ownerId: cpOwnerId || undefined,
        dueDate: cpDue || undefined,
      });
      if (!res.ok) {
        setCpErr(res.error);
        return;
      }
      toast.success(`CAPA ${res.capaNumber} created.`);
      setCapaDevId(null);
      setCpPlan("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleCloseCapa(capaId: string) {
    const remarks = window.prompt("QA closure review remarks (required):");
    if (!remarks?.trim()) return;
    const res = await updateCapaStatus({ capaId, status: "CLOSED", closureRemarks: remarks.trim() });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success("CAPA closed.");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => setInspOpen(true)}>New Inspection</Button>
          <Button size="sm" variant="outline" onClick={() => setSpecOpen(true)}>New Specification</Button>
          <Button size="sm" variant="secondary" onClick={() => setDevOpen(true)}>Log Deviation</Button>
        </div>
        <HelpDrawer guide={HELP_GUIDE} />
      </div>

      <p className="text-xs text-muted-foreground">
        Note: {products.length} product(s) and {materials.length} active material(s) available for authorized staff specifications (no limits are ever auto-generated).
      </p>

      <Tabs defaultValue="qa">
        <TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
          <TabsTrigger value="qa">QA Batch Disposition ({batches.length})</TabsTrigger>
          <TabsTrigger value="inspections">Inspections ({inspections.length})</TabsTrigger>
          <TabsTrigger value="specs">Specifications ({specs.length})</TabsTrigger>
          <TabsTrigger value="deviations">Deviations &amp; CAPA ({deviations.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="qa" className="mt-4 space-y-3">
          {batches.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No manufacturing batches awaiting QA disposition.
            </div>
          ) : (
            batches.map((b) => (
              <div key={b.id} className="rounded-lg border bg-card p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{b.batch_number}</span>
                      <StatusBadge status={b.qaDisposition} />
                      <span className="text-xs text-muted-foreground">{b.product?.name ?? "—"}</span>
                    </div>
                    {b.qaDispositionRemarks ? (
                      <p className="mt-1 text-xs text-muted-foreground">
                        Latest remarks: {b.qaDispositionRemarks}
                      </p>
                    ) : null}
                  </div>
                  <Button
                    size="sm"
                    onClick={() => {
                      setQaBatch(b);
                      setQaRemarks("");
                      setQaErr(null);
                    }}
                  >
                    QA Decision
                  </Button>
                </div>
                {b.qaHistory?.length > 0 ? (
                  <div className="border-t pt-2 space-y-1 text-xs text-muted-foreground">
                    <div className="font-medium text-foreground">Disposition history</div>
                    {b.qaHistory.map((h: any) => (
                      <div key={h.id}>
                        {h.fromDisposition} → <strong>{h.toDisposition}</strong> by {h.decidedByName || h.decidedBy} ({new Date(h.decidedAt).toLocaleString("en-IN")}): {h.remarks}
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ))
          )}
        </TabsContent>

        <TabsContent value="inspections" className="mt-4 space-y-3">
          {inspections.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No QC inspections logged yet.
            </div>
          ) : (
            inspections.map((i) => (
              <div key={i.id} className="flex flex-col gap-2 rounded-lg border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="text-sm space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{i.inspectionNumber}</span>
                    <StatusBadge status={i.status} />
                    <span className="text-xs text-muted-foreground">{i.inspectionType}</span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {i.batch ? `Batch: ${i.batch.batch_number} · ` : ""}
                    {i.lot ? `Lot: ${i.lot.internalLotNumber} · ` : ""}
                    {i.resultRemarks || "Pending review"}
                  </div>
                </div>
                <Button size="sm" variant="outline" onClick={() => { setRevInsp(i); setRevRemarks(""); setRevErr(null); }}>
                  Review
                </Button>
              </div>
            ))
          )}
        </TabsContent>

        <TabsContent value="specs" className="mt-4 space-y-3">
          {specs.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No specifications entered yet. Authorized QC/QA staff enter approved specs directly here.
            </div>
          ) : (
            specs.map((s) => (
              <div key={s.id} className="rounded-lg border bg-card p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{s.code} v{s.versionNumber}</span>
                    <StatusBadge status={s.status} />
                    <span className="text-xs text-muted-foreground">{s.specType}</span>
                  </div>
                  {s.status === "DRAFT" ? (
                    <Button size="sm" onClick={() => handleApproveSpec(s.id)}>QA Approve</Button>
                  ) : null}
                </div>
                <div className="text-xs text-muted-foreground">{s.title}</div>
                <div className="text-xs space-y-0.5">
                  {s.parameters.map((p: any) => (
                    <div key={p.id}>• {p.parameterName}{p.limitText ? ` — ${p.limitText}` : ""}</div>
                  ))}
                </div>
              </div>
            ))
          )}
        </TabsContent>

        <TabsContent value="deviations" className="mt-4 space-y-3">
          {deviations.length === 0 ? (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              No deviations logged.
            </div>
          ) : (
            deviations.map((dv) => (
              <div key={dv.id} className="rounded-lg border bg-card p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{dv.deviationNumber}</span>
                    <StatusBadge status={dv.status} />
                    <span className="rounded bg-muted px-2 py-0.5 text-xs">{dv.severity}</span>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => { setCapaDevId(dv.id); setCpErr(null); }}>+ CAPA</Button>
                    {dv.status !== "CLOSED" ? (
                      <Button size="sm" onClick={() => handleCloseDev(dv.id)}>QA Close</Button>
                    ) : null}
                  </div>
                </div>
                <div className="text-sm font-medium">{dv.title}</div>
                <div className="text-xs text-muted-foreground">{dv.description}</div>
                {dv.capas?.length > 0 ? (
                  <div className="border-t pt-2 space-y-1 text-xs">
                    {dv.capas.map((c: any) => (
                      <div key={c.id} className="flex flex-wrap items-center justify-between gap-2">
                        <span><strong>{c.capaNumber}</strong> ({c.actionType}): {c.actionPlan}</span>
                        {c.status !== "CLOSED" ? (
                          <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => handleCloseCapa(c.id)}>
                            QA Close CAPA
                          </Button>
                        ) : (
                          <StatusBadge status="CLOSED" />
                        )}
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ))
          )}
        </TabsContent>
      </Tabs>

      {/* QA Disposition Dialog */}
      <Dialog open={Boolean(qaBatch)} onOpenChange={(o) => !o && setQaBatch(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>QA Batch Disposition — {qaBatch?.batch_number}</DialogTitle>
            <DialogDescription>Strictly restricted to active named QA department users. Mandatory remarks stored permanently in history.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleQaSubmit} className="space-y-3">
            {qaErr ? <p className="rounded border border-red-200 bg-red-50 p-2 text-xs text-red-900">{qaErr}</p> : null}
            <div className="space-y-1">
              <Label htmlFor="qa-d">Disposition</Label>
              <select id="qa-d" value={qaDecision} onChange={(e) => setQaDecision(e.target.value as any)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
                <option value="HOLD">HOLD (quarantine, block dispatch)</option>
                <option value="RELEASED">RELEASED (allow FG &amp; dispatch)</option>
                <option value="REJECTED">REJECTED (block dispatch)</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="qa-r">Remarks (required)</Label>
              <Textarea id="qa-r" rows={3} value={qaRemarks} onChange={(e) => setQaRemarks(e.target.value)} required />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setQaBatch(null)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? "Saving..." : "Record QA Disposition"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* New Spec Dialog */}
      <Dialog open={specOpen} onOpenChange={setSpecOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New Quality Specification</DialogTitle>
            <DialogDescription>Entered by authorized QC staff. Approved specifications become read-only.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateSpec} className="space-y-3">
            {spErr ? <p className="rounded border border-red-200 bg-red-50 p-2 text-xs text-red-900">{spErr}</p> : null}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1"><Label htmlFor="sp-c">Spec code</Label><Input id="sp-c" value={spCode} onChange={(e) => setSpCode(e.target.value)} required /></div>
              <div className="space-y-1">
                <Label htmlFor="sp-t">Type</Label>
                <select id="sp-t" value={spType} onChange={(e) => setSpType(e.target.value as any)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
                  <option value="INCOMING">INCOMING</option>
                  <option value="IN_PROCESS">IN_PROCESS</option>
                  <option value="FINISHED_PRODUCT">FINISHED_PRODUCT</option>
                </select>
              </div>
            </div>
            <div className="space-y-1"><Label htmlFor="sp-ti">Title</Label><Input id="sp-ti" value={spTitle} onChange={(e) => setSpTitle(e.target.value)} required /></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1"><Label htmlFor="sp-p">Parameter</Label><Input id="sp-p" value={spParam} onChange={(e) => setSpParam(e.target.value)} required /></div>
              <div className="space-y-1"><Label htmlFor="sp-l">Limit (staff-entered)</Label><Input id="sp-l" value={spLimit} onChange={(e) => setSpLimit(e.target.value)} /></div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSpecOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? "Saving..." : "Save Draft Spec"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* New Inspection Dialog */}
      <Dialog open={inspOpen} onOpenChange={setInspOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>New QC Inspection</DialogTitle></DialogHeader>
          <form onSubmit={handleCreateInspection} className="space-y-3">
            {inErr ? <p className="rounded border border-red-200 bg-red-50 p-2 text-xs text-red-900">{inErr}</p> : null}
            <div className="space-y-1">
              <Label htmlFor="in-t">Type</Label>
              <select id="in-t" value={inType} onChange={(e) => setInType(e.target.value as any)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
                <option value="INCOMING">INCOMING</option>
                <option value="IN_PROCESS">IN_PROCESS</option>
                <option value="FINISHED_PRODUCT">FINISHED_PRODUCT</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="in-s">Specification (optional)</Label>
              <select id="in-s" value={inSpecId} onChange={(e) => setInSpecId(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
                <option value="">None</option>
                {specs.map((s) => <option key={s.id} value={s.id}>{s.code} v{s.versionNumber}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="in-b">Batch (optional)</Label>
              <select id="in-b" value={inBatchId} onChange={(e) => setInBatchId(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
                <option value="">None</option>
                {batches.map((b) => <option key={b.id} value={b.id}>{b.batch_number}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="in-l">Lot (optional)</Label>
              <select id="in-l" value={inLotId} onChange={(e) => setInLotId(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
                <option value="">None</option>
                {lots.map((l) => <option key={l.id} value={l.id}>{l.internalLotNumber} ({l.material.code})</option>)}
              </select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setInspOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? "Saving..." : "Create Inspection"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Review Inspection Dialog */}
      <Dialog open={Boolean(revInsp)} onOpenChange={(o) => !o && setRevInsp(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Review {revInsp?.inspectionNumber}</DialogTitle></DialogHeader>
          <form onSubmit={handleReviewInspection} className="space-y-3">
            {revErr ? <p className="rounded border border-red-200 bg-red-50 p-2 text-xs text-red-900">{revErr}</p> : null}
            <div className="space-y-1">
              <Label htmlFor="rv-s">Result</Label>
              <select id="rv-s" value={revStatus} onChange={(e) => setRevStatus(e.target.value as any)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
                <option value="UNDER_REVIEW">UNDER_REVIEW</option>
                <option value="PASS">PASS</option>
                <option value="FAIL">FAIL</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="rv-r">Remarks (required)</Label>
              <Textarea id="rv-r" rows={3} value={revRemarks} onChange={(e) => setRevRemarks(e.target.value)} required />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRevInsp(null)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? "Saving..." : "Save Review"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Log Deviation Dialog */}
      <Dialog open={devOpen} onOpenChange={setDevOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Log Deviation</DialogTitle></DialogHeader>
          <form onSubmit={handleCreateDev} className="space-y-3">
            {dvErr ? <p className="rounded border border-red-200 bg-red-50 p-2 text-xs text-red-900">{dvErr}</p> : null}
            <div className="space-y-1"><Label htmlFor="dv-t">Title</Label><Input id="dv-t" value={dvTitle} onChange={(e) => setDvTitle(e.target.value)} required /></div>
            <div className="space-y-1"><Label htmlFor="dv-d">Description</Label><Textarea id="dv-d" rows={2} value={dvDesc} onChange={(e) => setDvDesc(e.target.value)} required /></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="dv-s">Severity</Label>
                <select id="dv-s" value={dvSev} onChange={(e) => setDvSev(e.target.value as any)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
                  <option value="MINOR">MINOR</option><option value="MAJOR">MAJOR</option><option value="CRITICAL">CRITICAL</option>
                </select>
              </div>
              <div className="space-y-1"><Label htmlFor="dv-due">Due date</Label><Input id="dv-due" type="date" value={dvDue} onChange={(e) => setDvDue(e.target.value)} /></div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="dv-b">Batch</Label>
                <select id="dv-b" value={dvBatchId} onChange={(e) => setDvBatchId(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
                  <option value="">None</option>
                  {batches.map((b) => <option key={b.id} value={b.id}>{b.batch_number}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="dv-o">Owner</Label>
                <select id="dv-o" value={dvOwnerId} onChange={(e) => setDvOwnerId(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
                  <option value="">Unassigned</option>
                  {staff.map((u) => <option key={u.id} value={u.id}>{u.name || u.email}</option>)}
                </select>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDevOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? "Saving..." : "Log Deviation"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* CAPA Dialog */}
      <Dialog open={Boolean(capaDevId)} onOpenChange={(o) => !o && setCapaDevId(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Add CAPA</DialogTitle></DialogHeader>
          <form onSubmit={handleCreateCapa} className="space-y-3">
            {cpErr ? <p className="rounded border border-red-200 bg-red-50 p-2 text-xs text-red-900">{cpErr}</p> : null}
            <div className="space-y-1"><Label htmlFor="cp-p">Action plan</Label><Textarea id="cp-p" rows={3} value={cpPlan} onChange={(e) => setCpPlan(e.target.value)} required /></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="cp-o">Owner</Label>
                <select id="cp-o" value={cpOwnerId} onChange={(e) => setCpOwnerId(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2 text-sm">
                  <option value="">Unassigned</option>
                  {staff.map((u) => <option key={u.id} value={u.id}>{u.name || u.email}</option>)}
                </select>
              </div>
              <div className="space-y-1"><Label htmlFor="cp-d">Due date</Label><Input id="cp-d" type="date" value={cpDue} onChange={(e) => setCpDue(e.target.value)} /></div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCapaDevId(null)}>Cancel</Button>
              <Button type="submit" disabled={busy}>{busy ? "Saving..." : "Save CAPA"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
