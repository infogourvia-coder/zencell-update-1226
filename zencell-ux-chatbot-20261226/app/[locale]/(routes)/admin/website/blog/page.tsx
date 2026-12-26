import { listPosts } from "@/actions/cms/posts";
import { BlogAdmin } from "./BlogAdmin";
export default async function BlogPage() {
  const rows = await listPosts();
  return (
    <div className="p-6 space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Blog</h1>
        <p className="text-sm text-muted-foreground">Create and publish simple blog/knowledge posts. Save as Draft first, then publish (admin role required to publish).</p>
      </div>
      <BlogAdmin initial={rows as any[]} />
    </div>
  );
}
