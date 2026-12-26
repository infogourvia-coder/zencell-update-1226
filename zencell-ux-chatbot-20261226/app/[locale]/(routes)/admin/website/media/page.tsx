import { listMedia } from "@/actions/cms/media";
import { MediaAdmin } from "./MediaAdmin";

export default async function MediaPage() {
  const rows = await listMedia();
  return (
    <div className="p-6 space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Media</h1>
        <p className="text-sm text-muted-foreground">Upload images (WebP pipeline) and manage CMS media records.</p>
      </div>
      <MediaAdmin initial={rows as any[]} />
    </div>
  );
}
