import {
  getPlanningLookups,
  listProductionOrders,
  listProductionPlans,
} from "@/actions/erp/planning";
import Container from "../../components/ui/Container";
import { PlanningClient } from "./_components/PlanningClient";

export const dynamic = "force-dynamic";

export default async function PlanningPage() {
  const [plansRes, ordersRes, lookups] = await Promise.all([
    listProductionPlans(),
    listProductionOrders(),
    getPlanningLookups(),
  ]);

  const migrationRequired =
    plansRes.state === "migrationRequired" ||
    ordersRes.state === "migrationRequired" ||
    lookups.state === "migrationRequired";

  const errorMessage =
    plansRes.state === "error"
      ? plansRes.error
      : ordersRes.state === "error"
        ? ordersRes.error
        : lookups.state === "error"
          ? lookups.error
          : null;

  return (
    <Container
      title="Production Planning & Orders"
      description="Create plans from confirmed sales orders or authorized internal needs using APPROVED formulations, inspect shortages separately from open POs, reserve stock by FEFO, and generate production orders once per line."
    >
      <div className="space-y-4 overflow-x-hidden">
        {migrationRequired ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Phase 6 planning tables are pending database migration (`20261223160000_phase6_planning_procurement_qc`).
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
        <PlanningClient
          plans={plansRes.data as any[]}
          productionOrders={ordersRes.data as any[]}
          orders={lookups.state === "ok" ? lookups.orders : []}
          formulations={lookups.state === "ok" ? (lookups.formulations as any[]) : []}
          staff={lookups.state === "ok" ? lookups.staff : []}
        />
      </div>
    </Container>
  );
}
