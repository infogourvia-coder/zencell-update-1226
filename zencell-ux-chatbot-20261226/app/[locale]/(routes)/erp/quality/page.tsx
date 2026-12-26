import {
  getQualityLookups,
  listBatchesForQaDisposition,
  listDeviations,
  listQcInspections,
  listQualitySpecs,
} from "@/actions/erp/quality";
import Container from "../../components/ui/Container";
import { QualityClient } from "./_components/QualityClient";

export const dynamic = "force-dynamic";

export default async function QualityPage() {
  const [lookups, specsRes, inspRes, devRes, batchesRes] = await Promise.all([
    getQualityLookups(),
    listQualitySpecs(),
    listQcInspections(),
    listDeviations(),
    listBatchesForQaDisposition(),
  ]);

  const migrationRequired =
    lookups.state === "migrationRequired" ||
    specsRes.state === "migrationRequired" ||
    inspRes.state === "migrationRequired" ||
    devRes.state === "migrationRequired" ||
    batchesRes.state === "migrationRequired";

  const errorMessage =
    lookups.state === "error"
      ? lookups.error
      : specsRes.state === "error"
        ? specsRes.error
        : inspRes.state === "error"
          ? inspRes.error
          : devRes.state === "error"
            ? devRes.error
            : batchesRes.state === "error"
              ? batchesRes.error
              : null;

  return (
    <Container
      title="Quality Control & Assurance"
      description="Staff-entered specifications, QC inspections, deviations/CAPA, and strict QA batch disposition. Note: supports records and controls; not by itself GMP, Schedule M, or electronic-signature validation."
    >
      <div className="space-y-4 overflow-x-hidden">
        {migrationRequired ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Phase 8 quality tables are pending database migration (`20261223180000_phase8_qc_qa_disposition`).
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
        <QualityClient
          batches={batchesRes.data as any[]}
          inspections={inspRes.data as any[]}
          specs={specsRes.data as any[]}
          deviations={devRes.data as any[]}
          products={lookups.state === "ok" ? lookups.products : []}
          materials={lookups.state === "ok" ? lookups.materials : []}
          lots={lookups.state === "ok" ? lookups.lots : []}
          staff={lookups.state === "ok" ? lookups.staff : []}
        />
      </div>
    </Container>
  );
}
