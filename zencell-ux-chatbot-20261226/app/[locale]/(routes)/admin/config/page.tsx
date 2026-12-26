import { redirect } from "next/navigation";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { listNumberSeries } from "@/actions/admin/config/number-series";
import { listConfigOptions } from "@/actions/admin/config/config-options";
import { CONFIG_OPTION_CATEGORIES } from "@/lib/number-series-pure";
import { getBusinessTimezone } from "@/lib/business-time-server";
import { formatDateKeyInTimeZone } from "@/lib/business-time";
import Container from "../../components/ui/Container";
import { ConfigAdminClient } from "./_components/ConfigAdminClient";

export const dynamic = "force-dynamic";

export default async function AdminConfigPage() {
  try {
    await requireRole(["admin"]);
  } catch (e) {
    if (e instanceof AuthenticationError) redirect("/sign-in");
    if (e instanceof AuthorizationError) {
      return (
        <Container title="Config & Number Series" description="Administrator access required">
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">
            Only administrators can manage system dropdowns and number series.
          </div>
        </Container>
      );
    }
    throw e;
  }

  const initialCategory = CONFIG_OPTION_CATEGORIES[0].key;
  const [seriesRes, optionsRes, timeZone] = await Promise.all([
    listNumberSeries(),
    listConfigOptions(initialCategory, { includeInactive: true }),
    getBusinessTimezone().catch(() => "Asia/Kolkata"),
  ]);

  const currentYear = Number(formatDateKeyInTimeZone(new Date(), timeZone).slice(0, 4));
  const migrationPending =
    seriesRes.state === "migrationRequired" || optionsRes.state === "migrationRequired";

  return (
    <Container
      title="Config & Number Series"
      description="Manage concurrency-safe document numbering prefixes and configurable dropdown options."
    >
      <div className="space-y-4 overflow-x-hidden">
        {migrationPending ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Phase 3 configuration tables (`crm_NumberSeries`, `crm_ConfigOptions`) are pending database migration.
          </div>
        ) : null}
        {seriesRes.state === "error" ? (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
            {seriesRes.error || "Unable to load number series."}
          </div>
        ) : null}
        <ConfigAdminClient
          initialSeries={seriesRes.data}
          initialCategory={initialCategory}
          initialOptions={optionsRes.data as any}
          currentYear={currentYear}
        />
      </div>
    </Container>
  );
}
