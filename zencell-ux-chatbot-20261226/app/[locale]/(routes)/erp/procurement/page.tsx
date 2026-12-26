import {
  getProcurementLookups,
  listGoodsReceipts,
  listPendingIncomingQcLots,
  listPurchaseOrders,
  listPurchaseRequisitions,
} from "@/actions/erp/procurement";
import Container from "../../components/ui/Container";
import { ProcurementClient } from "./_components/ProcurementClient";

export const dynamic = "force-dynamic";

export default async function ProcurementPage() {
  const [lookups, prsRes, posRes, grnsRes, qcRes] = await Promise.all([
    getProcurementLookups(),
    listPurchaseRequisitions(),
    listPurchaseOrders(),
    listGoodsReceipts(),
    listPendingIncomingQcLots(),
  ]);

  const migrationRequired =
    lookups.state === "migrationRequired" ||
    prsRes.state === "migrationRequired" ||
    posRes.state === "migrationRequired" ||
    grnsRes.state === "migrationRequired" ||
    qcRes.state === "migrationRequired";

  const errorMessage =
    lookups.state === "error"
      ? lookups.error
      : prsRes.state === "error"
        ? prsRes.error
        : posRes.state === "error"
          ? posRes.error
          : grnsRes.state === "error"
            ? grnsRes.error
            : qcRes.state === "error"
              ? qcRes.error
              : null;

  return (
    <Container
      title="Procurement & Incoming QC"
      description="Purchase Requisitions → Approvals → Purchase Orders → Partial Goods Receipts (GRN) → QC-only release to Available Stock."
    >
      <div className="space-y-4 overflow-x-hidden">
        {migrationRequired ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Phase 6 procurement tables are pending database migration (`20261223160000_phase6_planning_procurement_qc`).
          </div>
        ) : null}
        {errorMessage ? (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
          >
            {errorMessage}
          </div>
        ) : null}
        <ProcurementClient
          prs={prsRes.data as any[]}
          pos={posRes.data as any[]}
          grns={grnsRes.data as any[]}
          qcLots={qcRes.data as any[]}
          suppliers={lookups.state === "ok" ? lookups.suppliers : []}
          materials={lookups.state === "ok" ? (lookups.materials as any[]) : []}
          uoms={lookups.state === "ok" ? lookups.uoms : []}
          plans={lookups.state === "ok" ? lookups.plans : []}
        />
      </div>
    </Container>
  );
}
