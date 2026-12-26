import { notFound } from "next/navigation";
import { getQuotation } from "@/actions/crm/quotations";
import Container from "../../../components/ui/Container";
import { QuotationDetailClient } from "./_components/QuotationDetailClient";

export const dynamic = "force-dynamic";

export default async function QuotationDetailPage({
  params,
}: {
  params: Promise<{ quotationId: string }>;
}) {
  const { quotationId } = await params;
  const res = await getQuotation(quotationId);

  if (res.state === "error") {
    return (
      <Container title="Quotation" description="Unable to load quotation">
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          {res.error || "Unable to load quotation."}
        </div>
      </Container>
    );
  }
  if (res.state === "migrationRequired") {
    return (
      <Container title="Quotation" description="Migration pending">
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Phase 4 quotation tables are pending database migration.
        </div>
      </Container>
    );
  }
  if (!res.data) notFound();

  return (
    <Container
      title={`Quotation ${res.data.quotation_number}`}
      description={res.data.account?.name || "Draft quotation"}
    >
      <QuotationDetailClient quotation={res.data} />
    </Container>
  );
}
