import Container from "../../components/ui/Container";
import { getIncomingPurchaseOrders } from "@/actions/crm/orders/incoming-pos";
import { IncomingPosClient } from "./IncomingPosClient";

export default async function IncomingPosPage() {
  const { data, migrationRequired, error } = await getIncomingPurchaseOrders();

  return (
    <Container
      title="PO to Review"
      description="Incoming purchase orders from Gmail label 'PO'. Human review is required before creating an order."
    >
      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : migrationRequired ? (
        <div className="rounded-md border border-amber-300 bg-amber-50/50 p-4 text-sm text-amber-900">
          Apply <code>prisma/migrations/20261222170000_phase7a_gmail_po</code> in development/staging to enable Gmail PO review.
        </div>
      ) : (
        <IncomingPosClient rows={data} />
      )}
    </Container>
  );
}
