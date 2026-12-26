import { listMaterials, listSuppliers, listUoms } from "@/actions/erp/masters";
import Container from "../../components/ui/Container";
import { MastersClient } from "./_components/MastersClient";

export const dynamic = "force-dynamic";

export default async function ErpMastersPage() {
  const [uomsRes, suppliersRes, materialsRes] = await Promise.all([
    listUoms(),
    listSuppliers(),
    listMaterials(),
  ]);

  const migrationPending =
    uomsRes.state === "migrationRequired" ||
    suppliersRes.state === "migrationRequired" ||
    materialsRes.state === "migrationRequired";

  return (
    <Container
      title="Manufacturing Masters"
      description="RM/PM items, suppliers, and Units of Measure with explicit conversion factors."
    >
      <div className="space-y-4 overflow-x-hidden">
        {migrationPending ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Phase 5 master tables are pending database migration.
          </div>
        ) : null}
        <MastersClient
          uoms={uomsRes.data as any[]}
          suppliers={suppliersRes.data as any[]}
          materials={materialsRes.data as any[]}
        />
      </div>
    </Container>
  );
}
