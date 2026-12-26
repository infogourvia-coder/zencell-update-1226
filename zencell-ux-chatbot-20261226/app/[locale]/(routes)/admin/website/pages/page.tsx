import { listPages } from "@/actions/cms/pages";
import { listMedia } from "@/actions/cms/media";
import { PagesAdmin } from "./PagesAdmin";

export default async function WebsitePagesPage() {
  const [pages, media] = await Promise.all([
    listPages().catch(() => []),
    listMedia().catch(() => []),
  ]);
  return (
    <div className="p-6 space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Pages</h1>
        <p className="text-sm text-muted-foreground">
          Edit website pages with plain forms (no JSON editing). Save draft, preview, publish, or rollback versions.
        </p>
      </div>
      <PagesAdmin initial={pages as any[]} media={media as any[]} />
    </div>
  );
}
