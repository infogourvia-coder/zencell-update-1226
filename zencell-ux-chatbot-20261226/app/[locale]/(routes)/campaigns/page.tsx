import { getCampaigns } from "@/actions/campaigns/get-campaigns";
import { getCampaignConfigStatus } from "@/lib/campaigns/config-status";
import { HelpDrawer } from "@/components/shared/HelpDrawer";
import { TAB_HELP_GUIDES } from "@/lib/guides/tab-guides";
import CampaignsView from "./components/CampaignsView";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export default async function CampaignsPage() {
  const campaigns = await getCampaigns();
  const cfg = getCampaignConfigStatus();
  return (
    <div className="flex flex-col gap-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Campaigns</h1>
          <p className="text-sm text-muted-foreground">
            Manage email campaigns via Resend + Inngest (delivery status comes strictly from provider events). WhatsApp uses click-to-send (`wa.me`) and is marked as sent manually — never as delivered.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <HelpDrawer guide={TAB_HELP_GUIDES.campaigns} />
          <Button asChild>
            <Link href="/campaigns/new">+ New Campaign</Link>
          </Button>
        </div>
      </div>
      {cfg.summary ? (
        <div
          role="alert"
          className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <strong>Not configured:</strong> {cfg.summary}
        </div>
      ) : null}
      <CampaignsView data={campaigns} />
    </div>
  );
}
