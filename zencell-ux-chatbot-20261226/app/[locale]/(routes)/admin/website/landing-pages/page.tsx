import { listLandingPages } from "@/actions/cms/landing-pages";
import { LandingPagesAdmin } from "./LandingPagesAdmin";

export default async function LandingPagesPage() {
  const rows = await listLandingPages();
  return (
    <div className="p-6 space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Landing Pages</h1>
        <p className="text-sm text-muted-foreground">Campaign landing pages. Save as Draft first, preview, then publish (admin role required to publish).</p>
      </div>
      <LandingPagesAdmin initial={rows as any[]} />
    </div>
  );
}
