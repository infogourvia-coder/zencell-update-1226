import { getSession } from "@/lib/auth-server";
import { getWhatsAppTemplates } from "@/actions/crm/whatsapp-queue";
import Container from "../../components/ui/Container";
import { WaTemplatesClient } from "./WaTemplatesClient";

export default async function WhatsAppTemplatesPage() {
  const session = await getSession();
  if (session?.user?.role !== "admin") {
    return (
      <Container title="WhatsApp Templates" description="Admin access required">
        <p className="text-sm text-muted-foreground">Only administrators can edit WhatsApp templates.</p>
      </Container>
    );
  }

  const templates = await getWhatsAppTemplates();

  return (
    <Container
      title="WhatsApp Templates (Click-to-Send)"
      description="Hindi and English templates per department and event. Uses wa.me links only — no Cloud API."
    >
      <WaTemplatesClient initial={templates} />
    </Container>
  );
}
