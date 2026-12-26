import { prismadb } from "@/lib/prisma";
import { listQuotations } from "@/actions/crm/quotations";
import Container from "../../components/ui/Container";
import { QuotationsListClient } from "./_components/QuotationsListClient";

export const dynamic = "force-dynamic";

export default async function QuotationsPage() {
  const [res, accounts] = await Promise.all([
    listQuotations(),
    prismadb.crm_Accounts
      .findMany({
        where: { deletedAt: null },
        orderBy: { name: "asc" },
        select: { id: true, name: true },
        take: 200,
      })
      .catch(() => []),
  ]);

  return (
    <Container
      title="Quotations"
      description="Create, revise, export PDF, and convert quotations into Sales Orders."
    >
      <div className="space-y-4 overflow-x-hidden">
        {res.state === "migrationRequired" ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Phase 4 quotation tables are pending database migration.
          </div>
        ) : null}
        <QuotationsListClient
          rows={res.data as any}
          accounts={accounts}
          error={res.state === "error" ? res.error || "Unable to load quotations." : null}
        />
      </div>
    </Container>
  );
}
