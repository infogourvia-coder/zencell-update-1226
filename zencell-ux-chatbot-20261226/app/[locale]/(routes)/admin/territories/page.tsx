import { getSession } from "@/lib/auth-server";
import Container from "../../components/ui/Container";
import { listTerritories } from "@/actions/crm/territories/territories";
import { TerritoriesAdmin } from "./_components/TerritoriesAdmin";

const TerritoriesPage = async () => {
  const session = await getSession();
  if (session?.user?.role !== "admin") {
    return (
      <Container title="Territory Management" description="Admin access required">
        <p className="text-sm text-muted-foreground">Only administrators can manage PCD territories.</p>
      </Container>
    );
  }
  const res = await listTerritories();
  const rows = (res as any).data ?? [];
  return (
    <div className="p-6 space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Territory management</h1>
        <p className="text-sm text-muted-foreground">Manage PCD territory availability. Public checks only see Available / Please contact us.</p>
      </div>
      <TerritoriesAdmin initial={rows} />
    </div>
  );
};

export default TerritoriesPage;
