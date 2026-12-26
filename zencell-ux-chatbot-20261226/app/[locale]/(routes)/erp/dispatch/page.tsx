import {
  getPackingAndDispatchLookups,
  listDispatches,
  listFinishedGoodsStock,
  listPackingBatches,
} from "@/actions/erp/dispatch-trace";
import Container from "../../components/ui/Container";
import { DispatchTraceClient } from "./_components/DispatchTraceClient";

export const dynamic = "force-dynamic";

export default async function DispatchTracePage() {
  const [lookups, packingRes, fgRes, dispatchesRes] = await Promise.all([
    getPackingAndDispatchLookups(),
    listPackingBatches(),
    listFinishedGoodsStock(),
    listDispatches(),
  ]);

  const migrationRequired =
    lookups.state === "migrationRequired" ||
    packingRes.state === "migrationRequired" ||
    fgRes.state === "migrationRequired" ||
    dispatchesRes.state === "migrationRequired";

  const errorMessage =
    lookups.state === "error"
      ? lookups.error
      : packingRes.state === "error"
        ? packingRes.error
        : fgRes.state === "error"
          ? fgRes.error
          : dispatchesRes.state === "error"
            ? dispatchesRes.error
            : null;

  return (
    <Container
      title="Packing, Finished Goods, Dispatch & Traceability"
      description="Link packing batches and PM lots, receive only QA RELEASED batches into Finished Goods, create partial dispatches (over-dispatch blocked), and trace batches forward/backward with CSV/XLSX export and printable history."
    >
      <div className="space-y-4 overflow-x-hidden">
        {migrationRequired ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Phase 9 tables are pending database migration (`20261223190000_phase9_packing_fg_dispatch_trace`).
          </div>
        ) : null}
        {errorMessage ? (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
            {errorMessage}
          </div>
        ) : null}
        <DispatchTraceClient
          packingBatches={packingRes.data as any[]}
          fgStock={fgRes.data as any[]}
          dispatches={dispatchesRes.data as any[]}
          batches={lookups.state === "ok" ? (lookups.batches as any[]) : []}
          pmLots={lookups.state === "ok" ? (lookups.pmLots as any[]) : []}
          orders={lookups.state === "ok" ? (lookups.orders as any[]) : []}
        />
      </div>
    </Container>
  );
}
