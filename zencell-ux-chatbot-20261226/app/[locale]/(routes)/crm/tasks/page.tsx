import Container from "../../components/ui/Container";
import { getMyOrderTasksToday } from "@/actions/crm/orders/order-tasks";
import { HelpDrawer } from "@/components/shared/HelpDrawer";
import { TAB_HELP_GUIDES } from "@/lib/guides/tab-guides";
import { MyTasksClient } from "./MyTasksClient";

export default async function MyTasksPage() {
  const { data: tasks, migrationRequired } = await getMyOrderTasksToday();

  return (
    <Container
      title="My Tasks Today"
      description="Quick updates: Accept, Done, or report a Problem."
    >
      <div className="mb-3 flex justify-end">
        <HelpDrawer guide={TAB_HELP_GUIDES.tasks} />
      </div>
      {migrationRequired ? (
        <div className="rounded-md border border-amber-300 bg-amber-50/50 p-4 text-sm text-amber-900">
          Phase 7 migration is pending. Apply it in development/staging to start using manufacturing tasks.
        </div>
      ) : (
        <MyTasksClient tasks={tasks} />
      )}
    </Container>
  );
}
