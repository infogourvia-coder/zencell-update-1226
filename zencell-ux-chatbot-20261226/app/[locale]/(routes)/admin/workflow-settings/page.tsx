import { getSession } from "@/lib/auth-server";
import { prismadb } from "@/lib/prisma";
import { getFull17StageWorkflowRules } from "@/actions/crm/orders/workflow-rules";
import Container from "../../components/ui/Container";
import { WorkflowSettingsClient } from "./WorkflowSettingsClient";

export default async function WorkflowSettingsPage() {
  const session = await getSession();
  if (session?.user?.role !== "admin") {
    return (
      <Container title="Workflow Settings" description="Admin access required">
        <p className="text-sm text-muted-foreground">Only administrators can edit order workflow rules.</p>
      </Container>
    );
  }

  const [rules, staffRows] = await Promise.all([
    getFull17StageWorkflowRules(),
    prismadb.users
      .findMany({
        where: { active: true },
        orderBy: { name: "asc" },
        select: { id: true, name: true, email: true, department: true },
      })
      .catch(() => []),
  ]);

  return (
    <Container
      title="Order Workflow Settings"
      description="Configure stages, departments, default & backup staff, and due times."
    >
      <WorkflowSettingsClient
        initialRules={rules}
        staff={staffRows.map((u) => ({
          id: u.id,
          label: `${u.name || u.email}${u.department ? ` (${u.department})` : ""}`,
        }))}
      />
    </Container>
  );
}
