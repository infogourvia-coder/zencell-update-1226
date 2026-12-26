import {
  getBatchLookups,
  listBatches,
  listMaterialRequisitions,
  listStageConfigs,
} from "@/actions/erp/batches";
import Container from "../../components/ui/Container";
import { BatchesClient } from "./_components/BatchesClient";

export const dynamic = "force-dynamic";

export default async function BatchesPage() {
  const [lookups, batchesRes, mrsRes, configsRes] = await Promise.all([
    getBatchLookups(),
    listBatches(),
    listMaterialRequisitions(),
    listStageConfigs(),
  ]);

  const migrationRequired =
    lookups.state === "migrationRequired" ||
    batchesRes.state === "migrationRequired" ||
    mrsRes.state === "migrationRequired" ||
    configsRes.state === "migrationRequired";

  const errorMessage =
    lookups.state === "error"
      ? lookups.error
      : batchesRes.state === "error"
        ? batchesRes.error
        : mrsRes.state === "error"
          ? mrsRes.error
          : configsRes.state === "error"
            ? configsRes.error
            : null;

  return (
    <Container
      title="Material Issue & Batch Manufacturing"
      description="Issue approved unexpired lots against requisitions, reconcile consumed/returned/wastage quantities, manage globally unique batches (internal or sales order), and record configurable stage in-process checks."
    >
      <div className="space-y-4 overflow-x-hidden">
        {migrationRequired ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Phase 7 tables are pending database migration (`20261223170000_phase7_material_issue_batches`). Run the duplicate batch-number pre-check before applying to any database with existing data.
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
        <BatchesClient
          batches={batchesRes.data as any[]}
          mrs={mrsRes.data as any[]}
          stageConfigs={configsRes.data as any[]}
          productionOrders={lookups.state === "ok" ? (lookups.productionOrders as any[]) : []}
          products={lookups.state === "ok" ? lookups.products : []}
          formulations={lookups.state === "ok" ? lookups.formulations : []}
          materials={lookups.state === "ok" ? lookups.materials : []}
          lots={lookups.state === "ok" ? lookups.lots : []}
          staff={lookups.state === "ok" ? lookups.staff : []}
          orders={lookups.state === "ok" ? lookups.orders : []}
        />
      </div>
    </Container>
  );
}
