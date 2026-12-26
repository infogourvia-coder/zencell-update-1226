import { listFormulations } from "@/actions/erp/formulations";
import { listMaterials, listUoms } from "@/actions/erp/masters";
import { requirePermission } from "@/lib/authz";
import { prismadb } from "@/lib/prisma";
import Container from "../../components/ui/Container";
import { FormulationsClient } from "./_components/FormulationsClient";
import { NewFormulationForm } from "./_components/NewFormulationForm";

export const dynamic = "force-dynamic";

export default async function FormulationsPage() {
  const [res, materialsRes, uomsRes] = await Promise.all([
    listFormulations(),
    listMaterials(),
    listUoms(),
  ]);

  // Form sirf unhe dikhe jinke paas create permission hai
  let canCreate = true;
  try {
    await requirePermission("formulations", "create");
  } catch {
    canCreate = false;
  }

  const products = canCreate
    ? await prismadb.crm_Products.findMany({
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      })
    : [];

  return (
    <Container
      title="Formulations & BOM"
      description="Versioned RM/PM formulas. Approved versions are read-only and require QA approval."
    >
      <div className="space-y-4 overflow-x-hidden">
        {res.state === "migrationRequired" ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Phase 5 formulation tables are pending database migration.
          </div>
        ) : null}
        {res.state === "error" ? (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
            {res.error}
          </div>
        ) : null}
        {canCreate ? (
          <NewFormulationForm
            products={products}
            materials={materialsRes.data as any[]}
            uoms={uomsRes.data as any[]}
          />
        ) : (
          <p className="text-sm">
            Naya formulation banane ke liye aapke user ke paas permission nahi hai.
          </p>
        )}
        <FormulationsClient formulations={res.data as any[]} />
      </div>
    </Container>
  );
}
