import { listMaterialLotsWithBalances } from "@/actions/erp/inventory";
import Container from "../../components/ui/Container";
import { InventoryClient } from "./_components/InventoryClient";

export const dynamic = "force-dynamic";

export default async function InventoryPage() {
  const res = await listMaterialLotsWithBalances();

  return (
    <Container
      title="Material Stock & Lots"
      description="Ledger-derived RM/PM balances, lot tracking, and QC-pending opening stock import."
    >
      <div className="space-y-4 overflow-x-hidden">
        {res.state === "migrationRequired" ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Phase 5 inventory &amp; stock ledger tables are pending database migration.
          </div>
        ) : null}
        <InventoryClient
          lots={res.data as any[]}
          error={res.state === "error" ? res.error || "Unable to load inventory." : null}
        />
      </div>
    </Container>
  );
}
