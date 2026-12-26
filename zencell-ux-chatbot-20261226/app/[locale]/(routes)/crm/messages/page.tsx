import Container from "../../components/ui/Container";
import { getMyWhatsAppQueue } from "@/actions/crm/whatsapp-queue";
import { MessagesQueueClient } from "./MessagesQueueClient";

export default async function WhatsAppMessagesQueuePage() {
  const { data, migrationRequired, cloudApiConfigured } = await getMyWhatsAppQueue();

  return (
    <Container
      title="Messages to Send (WhatsApp)"
      description={
        cloudApiConfigured
          ? "WhatsApp Cloud API is configured for automated delivery with webhook status tracking. Click-to-send (wa.me) remains available as a manual backup."
          : "Click-to-send mode (wa.me): Messages open in WhatsApp for you to press Send. Status never falsely reports 'delivered' without provider confirmation."
      }
    >
      {migrationRequired ? (
        <div className="rounded-md border border-amber-300 bg-amber-50/50 p-4 text-sm text-amber-900">
          Apply pending Prisma migrations in development/staging to enable the WhatsApp queue.
        </div>
      ) : (
        <MessagesQueueClient rows={data} />
      )}
    </Container>
  );
}
