import { getSession } from "@/lib/auth-server";
import Container from "../../../components/ui/Container";
import { getSiteSettings } from "@/actions/cms/site-settings";
import { listMedia } from "@/actions/cms/media";
import { SettingsForm } from "./SettingsForm";

export default async function WebsiteSettingsPage() {
  const session = await getSession();
  if (session?.user?.role !== "admin") {
    return (
      <Container title="Site Settings" description="Admin access required">
        <p className="text-sm text-muted-foreground">Only administrators can modify company profile and site settings.</p>
      </Container>
    );
  }
  const [settings, media] = await Promise.all([
    getSiteSettings().catch(() => null),
    listMedia().catch(() => []),
  ]);
  return (
    <div className="p-6 space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Site Settings</h1>
        <p className="text-sm text-muted-foreground">
          Edit logo, header menu, footer, contact details, business hours, legal IDs, default OG image, and tracking IDs.
        </p>
      </div>
      <SettingsForm initial={settings as any} media={media as any[]} />
    </div>
  );
}
