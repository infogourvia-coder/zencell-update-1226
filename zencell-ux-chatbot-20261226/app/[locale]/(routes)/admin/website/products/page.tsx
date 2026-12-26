import { getSession } from "@/lib/auth-server";
import {
  getCatalogueProductStats,
  getCategoryAndStateContent,
  listCatalogueProductsAdmin,
} from "@/actions/cms/catalogue";
import { WebsiteProductsAdmin } from "./WebsiteProductsAdmin";

export default async function WebsiteProductsPage() {
  const [session, listRes, statsRes, featuredRes, reviewRes, contentRes] = await Promise.all([
    getSession(),
    listCatalogueProductsAdmin({ status: "all", page: 1, pageSize: 25 }),
    getCatalogueProductStats(),
    listCatalogueProductsAdmin({ status: "featured", page: 1, pageSize: 30 }),
    listCatalogueProductsAdmin({ status: "review", page: 1, pageSize: 100 }),
    getCategoryAndStateContent(),
  ]);

  const isAdmin = session?.user?.role === "admin";
  const stats = (statsRes as any)?.data ?? {
    total: 0,
    published: 0,
    draft: 0,
    needsReview: 0,
    featured: 0,
    deleted: 0,
  };
  const content = (contentRes as any)?.data ?? { category_content: {}, state_content: {} };

  return (
    <div className="space-y-4 p-6">
      <div>
        <h1 className="text-2xl font-semibold">Catalogue CMS</h1>
        <p className="text-sm text-muted-foreground">
          Manage products, review drafts, reorder the Top 30 featured list, edit SEO/category/state copy, and import/export spreadsheets.
        </p>
      </div>
      <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
        <span className="font-medium">Internal isolation:</span> <code>remarks</code>, <code>draftReason</code>, and <code>duplicateOf</code> are strictly admin-only and never reach public pages or APIs.
      </div>
      <WebsiteProductsAdmin
        initialRows={(listRes as any)?.data ?? []}
        initialTotal={(listRes as any)?.total ?? 0}
        initialStats={stats}
        initialFeatured={(featuredRes as any)?.data ?? []}
        initialReviewRows={(reviewRes as any)?.data ?? []}
        initialCategoryContent={content.category_content ?? {}}
        initialStateContent={content.state_content ?? {}}
        isAdmin={isAdmin}
      />
    </div>
  );
}
