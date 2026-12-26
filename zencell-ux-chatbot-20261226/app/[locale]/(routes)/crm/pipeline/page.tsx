import { getPipelineBoard } from "@/actions/crm/pipeline";
import Container from "../../components/ui/Container";
import { PipelineClient } from "./_components/PipelineClient";

export const dynamic = "force-dynamic";

export default async function SalesPipelinePage() {
  const res = await getPipelineBoard();

  return (
    <Container
      title="Sales Pipeline"
      description="Configurable stages from New Inquiry to Completed, with Lost/Cancelled reason tracking."
    >
      <div className="space-y-4 overflow-x-hidden">
        {res.state === "migrationRequired" ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Phase 4 pipeline columns are pending database migration.
          </div>
        ) : null}
        <PipelineClient
          stages={res.stages}
          initialItems={res.items}
          error={res.state === "error" ? res.error || "Unable to load pipeline." : null}
        />
      </div>
    </Container>
  );
}
