import { getSession } from "@/lib/auth-server";
import Container from "../../components/ui/Container";
import { getFunnelSettings } from "@/lib/crm/funnel-settings";
import FunnelSettingsForm from "./_components/FunnelSettingsForm";

const FunnelSettingsPage = async () => {
  const session = await getSession();
  if (session?.user?.role !== "admin") {
    return (
      <Container title="Funnel Settings" description="Admin access required">
        <p className="text-sm text-muted-foreground">Only administrators can manage escalation and funnel timing settings.</p>
      </Container>
    );
  }
  const settings = await getFunnelSettings();
  return <FunnelSettingsForm initial={settings} />;
};

export default FunnelSettingsPage;
