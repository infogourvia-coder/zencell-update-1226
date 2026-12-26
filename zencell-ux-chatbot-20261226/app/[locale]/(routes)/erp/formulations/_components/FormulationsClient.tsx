"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ResponsiveDataList } from "@/components/shared/ResponsiveDataList";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { HelpDrawer } from "@/components/shared/HelpDrawer";
import {
  approveFormulation,
  createFormulationRevision,
  submitFormulationForReview,
} from "@/actions/erp/formulations";

export function FormulationsClient({ formulations }: { formulations: any[] }) {
  const router = useRouter();
  const [workingId, setWorkingId] = React.useState<string | null>(null);
  const [revTarget, setRevTarget] = React.useState<any | null>(null);

  const handleSubmitReview = async (id: string) => {
    setWorkingId(id);
    const res = await submitFormulationForReview(id);
    setWorkingId(null);
    if (!res.ok) return toast.error(res.error);
    toast.success("Submitted for QA review.");
    router.refresh();
  };

  const handleApprove = async (id: string) => {
    setWorkingId(id);
    const res = await approveFormulation(id);
    setWorkingId(null);
    if (!res.ok) return toast.error(res.error);
    toast.success("Formulation approved by QA.");
    router.refresh();
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <HelpDrawer
          guide={{
            title: "Formulations & BOM",
            purpose: "Versioned Bill of Materials for RM and PM lines. Approved versions are strictly read-only.",
            whoUsesIt: "Production creates drafts; authorized QA department staff approve versions.",
            statuses: [
              { status: "DRAFT", meaning: "Editable working draft." },
              { status: "IN_REVIEW", meaning: "Awaiting QA approval." },
              { status: "APPROVED", meaning: "Read-only controlled version. Use Create New Version for corrections." },
              { status: "RETIRED", meaning: "Read-only historical version." },
            ],
          }}
        />
      </div>

      <ResponsiveDataList
        rows={formulations}
        getRowKey={(f) => f.id}
        emptyTitle="No formulations entered yet"
        emptyDescription="Authorized staff enter approved formulations here (the AI never invents pharmaceutical formulas)."
        columns={[
          {
            key: "product",
            header: "Product",
            render: (f) => (
              <div>
                <p className="font-semibold">{f.product?.name || "—"}</p>
                <p className="font-mono text-[11px] text-muted-foreground">v{f.versionNumber}</p>
              </div>
            ),
          },
          {
            key: "batchSize",
            header: "Standard Batch Size",
            render: (f) => `${f.standardBatchSize} ${f.uom?.code || ""}`,
          },
          {
            key: "lines",
            header: "Lines",
            render: (f) => `${(f.lines || []).length} line(s)`,
          },
          { key: "status", header: "Status", render: (f) => <StatusBadge status={f.status} /> },
          {
            key: "actions",
            header: "Actions",
            render: (f) => (
              <div className="flex flex-wrap gap-2">
                {f.status === "DRAFT" ? (
                  <Button size="sm" variant="outline" disabled={workingId === f.id} onClick={() => handleSubmitReview(f.id)}>
                    Submit Review
                  </Button>
                ) : null}
                {f.status === "IN_REVIEW" ? (
                  <Button size="sm" disabled={workingId === f.id} onClick={() => handleApprove(f.id)}>
                    QA Approve
                  </Button>
                ) : null}
                {f.status === "APPROVED" ? (
                  <Button size="sm" variant="outline" onClick={() => setRevTarget(f)}>
                    Create New Version
                  </Button>
                ) : null}
              </div>
            ),
          },
        ]}
        renderCard={(f) => (
          <div className="space-y-2 text-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold">{f.product?.name || "—"} (v{f.versionNumber})</p>
                <p className="text-xs text-muted-foreground">
                  Std batch: {f.standardBatchSize} {f.uom?.code || ""} • {(f.lines || []).length} lines
                </p>
              </div>
              <StatusBadge status={f.status} />
            </div>
            <div className="flex flex-wrap gap-2">
              {f.status === "DRAFT" ? (
                <Button size="sm" variant="outline" disabled={workingId === f.id} onClick={() => handleSubmitReview(f.id)}>
                  Submit Review
                </Button>
              ) : null}
              {f.status === "IN_REVIEW" ? (
                <Button size="sm" disabled={workingId === f.id} onClick={() => handleApprove(f.id)}>
                  QA Approve
                </Button>
              ) : null}
              {f.status === "APPROVED" ? (
                <Button size="sm" variant="outline" onClick={() => setRevTarget(f)}>
                  Create New Version
                </Button>
              ) : null}
            </div>
          </div>
        )}
      />

      <ConfirmDialog
        open={Boolean(revTarget)}
        onOpenChange={(open) => {
          if (!open) setRevTarget(null);
        }}
        title="Create New Formulation Version"
        description="Approved versions are read-only. Enter the reason for creating a new Draft revision."
        confirmLabel="Create Revision"
        requireReason
        reasonLabel="Revision reason"
        loading={Boolean(workingId)}
        onConfirm={async (reason) => {
          if (!revTarget || !reason) return;
          setWorkingId(revTarget.id);
          const res = await createFormulationRevision({ id: revTarget.id, reason });
          setWorkingId(null);
          if (!res.ok) {
            toast.error(res.error);
            return;
          }
          toast.success(`Created Draft v${res.data.versionNumber}.`);
          setRevTarget(null);
          router.refresh();
        }}
      />
    </div>
  );
}
