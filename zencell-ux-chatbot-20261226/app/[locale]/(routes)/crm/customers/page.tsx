import Link from "next/link";
import { prismadb } from "@/lib/prisma";
import { requirePermission, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { describeDatabaseError, isMissingSchemaError } from "@/lib/prisma-errors";
import Container from "../../components/ui/Container";
import { HelpDrawer } from "@/components/shared/HelpDrawer";
import { CustomersListClient } from "./_components/CustomersListClient";

export const dynamic = "force-dynamic";

export default async function CustomersPage() {
  try {
    await requirePermission("crm", "view");
  } catch (e) {
    if (e instanceof AuthenticationError) {
      return (
        <Container title="Customers" description="Sign in required">
          <p className="text-sm text-muted-foreground">Please sign in to view customers.</p>
        </Container>
      );
    }
    if (e instanceof AuthorizationError) {
      return (
        <Container title="Customers" description="Access denied">
          <p className="text-sm text-muted-foreground">You do not have permission to view customers.</p>
        </Container>
      );
    }
    throw e;
  }

  let rows: Array<{
    id: string;
    name: string;
    email: string | null;
    office_phone: string | null;
    billing_city: string | null;
    billing_state: string | null;
    status: string | null;
    gstin: string | null;
  }> = [];
  let error: string | null = null;
  let migrationRequired = false;

  try {
    rows = await prismadb.crm_Accounts.findMany({
      where: { deletedAt: null, type: "Customer" },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        email: true,
        office_phone: true,
        billing_city: true,
        billing_state: true,
        status: true,
        gstin: true,
      },
      take: 500,
    });
  } catch (err) {
    if (isMissingSchemaError(err)) {
      migrationRequired = true;
    } else {
      console.error("[CUSTOMERS_PAGE]", err);
      error = describeDatabaseError(err, "Unable to load customers");
    }
  }

  return (
    <Container
      title="Customers"
      description="Customer accounts (same database table as Accounts with type = Customer)."
    >
      <div className="space-y-4 overflow-x-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link href="/crm/accounts" className="text-xs font-medium text-primary hover:underline">
            Manage all Accounts →
          </Link>
          <HelpDrawer
            guide={{
              title: "Customers",
              purpose: "Filtered view of Accounts marked as Customer — no duplicate customer table is maintained.",
              whoUsesIt: "Sales, Accounts, Managers, and Admins.",
              nextStep: "Open a customer account to view linked contacts, opportunities, quotations, and orders.",
            }}
          />
        </div>
        {migrationRequired ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Accounts table is pending database migration.
          </div>
        ) : null}
        <CustomersListClient rows={rows} error={error} />
      </div>
    </Container>
  );
}
