"use client";

import { useCallback, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  Copy,
  Download,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CATALOGUE_CATEGORIES } from "@/lib/catalogue";
import {
  bulkCatalogueAction,
  duplicateCatalogueProduct,
  getCatalogueProductStats,
  importCatalogueSpreadsheet,
  listCatalogueProductsAdmin,
  restoreCatalogueProduct,
  softDeleteCatalogueProduct,
  toggleFeaturedProduct,
  updateCatalogueProduct,
} from "@/actions/cms/catalogue";
import { ProductFormDialog, type AdminProductRow } from "./ProductFormDialog";
import { TopFeaturedReorder } from "./TopFeaturedReorder";
import { CategoryStateSeoTab } from "./CategoryStateSeoTab";

type Stats = {
  total: number;
  published: number;
  draft: number;
  needsReview: number;
  featured: number;
  deleted: number;
};

export function WebsiteProductsAdmin({
  initialRows,
  initialTotal,
  initialStats,
  initialFeatured,
  initialReviewRows,
  initialCategoryContent,
  initialStateContent,
  isAdmin,
}: {
  initialRows: AdminProductRow[];
  initialTotal: number;
  initialStats: Stats;
  initialFeatured: AdminProductRow[];
  initialReviewRows: AdminProductRow[];
  initialCategoryContent: Record<string, any>;
  initialStateContent: Record<string, any>;
  isAdmin: boolean;
}) {
  const [rows, setRows] = useState<AdminProductRow[]>(initialRows);
  const [total, setTotal] = useState(initialTotal);
  const [stats, setStats] = useState<Stats>(initialStats);
  const [featuredRows, setFeaturedRows] = useState<AdminProductRow[]>(initialFeatured);
  const [reviewRows, setReviewRows] = useState<AdminProductRow[]>(initialReviewRows);

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft" | "deleted">("all");
  const [page, setPage] = useState(1);
  const pageSize = 25;
  const [loading, setLoading] = useState(false);

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AdminProductRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminProductRow | null>(null);
  const [reviewVerified, setReviewVerified] = useState<Record<string, boolean>>({});

  // Import preview state
  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importPreview, setImportPreview] = useState<any>(null);
  const [importing, setImporting] = useState(false);

  const refresh = useCallback(
    async (opts?: { page?: number; search?: string; category?: string; status?: "all" | "published" | "draft" | "deleted" }) => {
      const nextPage = opts?.page ?? page;
      const nextSearch = opts?.search ?? search;
      const nextCategory = opts?.category ?? category;
      const nextStatus = opts?.status ?? statusFilter;
      setLoading(true);
      const [listRes, statsRes, featRes, revRes] = await Promise.all([
        listCatalogueProductsAdmin({ search: nextSearch, category: nextCategory, status: nextStatus, page: nextPage, pageSize }),
        getCatalogueProductStats(),
        listCatalogueProductsAdmin({ status: "featured", page: 1, pageSize: 30 }),
        listCatalogueProductsAdmin({ status: "review", page: 1, pageSize: 100 }),
      ]);
      setLoading(false);
      if (!(listRes as any)?.error) {
        setRows(listRes.data as AdminProductRow[]);
        setTotal(listRes.total);
      }
      if ((statsRes as any)?.data) setStats((statsRes as any).data);
      if (!(featRes as any)?.error) setFeaturedRows(featRes.data as AdminProductRow[]);
      if (!(revRes as any)?.error) setReviewRows(revRes.data as AdminProductRow[]);
      setSelected(new Set());
    },
    [page, search, category, statusFilter]
  );

  const allSelected = rows.length > 0 && rows.every((r) => r.id && selected.has(r.id));
  const toggleAll = () => {
    if (allSelected) setSelected(new Set());
    else setSelected(new Set(rows.map((r) => r.id!).filter(Boolean)));
  };
  const toggleOne = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBulk = async (action: "publish" | "unpublish" | "delete" | "restore") => {
    if (selected.size === 0) return;
    if (action === "delete" && !confirm(`Soft-delete ${selected.size} selected product(s)?`)) return;
    const res = await bulkCatalogueAction({ ids: Array.from(selected), action });
    if ((res as any)?.error) {
      toast.error((res as any).error);
      return;
    }
    const skipped = (res as any)?.skipped ?? 0;
    toast.success(`Updated ${(res as any)?.updated ?? 0} product(s)${skipped ? ` (${skipped} skipped — verification required)` : ""}`);
    refresh();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget?.id) return;
    const res = await softDeleteCatalogueProduct(deleteTarget.id);
    setDeleteTarget(null);
    if ((res as any)?.error) toast.error((res as any).error);
    else {
      toast.success("Product moved to Deleted (soft delete)");
      refresh();
    }
  };

  const handleRestore = async (id: string) => {
    const res = await restoreCatalogueProduct(id);
    if ((res as any)?.error) toast.error((res as any).error);
    else {
      toast.success("Product restored as Draft");
      refresh();
    }
  };

  const handleDuplicate = async (id: string) => {
    const res = await duplicateCatalogueProduct(id);
    if ((res as any)?.error) toast.error((res as any).error);
    else {
      toast.success("Product duplicated as Draft");
      refresh();
    }
  };

  const handleToggleFeatured = async (row: AdminProductRow) => {
    if (!row.id) return;
    const res = await toggleFeaturedProduct(row.id, row.featuredRank == null);
    if ((res as any)?.error) toast.error((res as any).error);
    else {
      toast.success(row.featuredRank == null ? "Added to Top 30" : "Removed from Top 30");
      refresh();
    }
  };

  const handlePublishReview = async (row: AdminProductRow) => {
    if (!row.id) return;
    const needsVer = row.draftReason === "needs_verification";
    const verified = Boolean(reviewVerified[row.id]);
    if (needsVer && !verified) {
      toast.error('Tick "Verified against approval letter" before publishing.');
      return;
    }
    const res = await updateCatalogueProduct({
      id: row.id,
      code: row.code,
      name: row.name,
      slug: row.slug,
      generic_name: row.generic_name,
      strength: row.strength,
      composition: row.composition,
      dosage_form: row.dosage_form,
      category_slug: row.category_slug as any,
      packaging: (row.packaging || null) as any,
      veterinary: row.veterinary,
      exportOnly: row.exportOnly,
      manufacturer: row.manufacturer,
      licenceRef: row.licenceRef,
      approvalDate: row.approvalDate,
      status: "ACTIVE",
      draftReason: row.draftReason,
      duplicateOf: row.duplicateOf,
      featuredRank: row.featuredRank,
      image: row.image,
      brand_name: row.brand_name,
      pack_size: row.pack_size,
      seoTitle: row.seoTitle,
      seoDescription: row.seoDescription,
      short_description: row.short_description,
      remarks: row.remarks,
      verifiedAgainstApproval: needsVer ? verified : row.verifiedAgainstApproval,
    });
    if ((res as any)?.error) toast.error((res as any).error);
    else {
      toast.success(`Published ${row.name}`);
      refresh();
    }
  };

  const handlePreviewImport = async () => {
    if (!importFile) return;
    setImporting(true);
    const fd = new FormData();
    fd.set("file", importFile);
    fd.set("previewOnly", "true");
    const res = await importCatalogueSpreadsheet(fd);
    setImporting(false);
    if ((res as any)?.error) toast.error((res as any).error);
    else setImportPreview(res);
  };

  const handleApplyImport = async () => {
    if (!importFile) return;
    setImporting(true);
    const fd = new FormData();
    fd.set("file", importFile);
    fd.set("previewOnly", "false");
    const res = await importCatalogueSpreadsheet(fd);
    setImporting(false);
    if ((res as any)?.error) toast.error((res as any).error);
    else {
      toast.success(`Import complete: ${(res as any).created} created, ${(res as any).updated} updated, ${(res as any).skipped} skipped`);
      setImportOpen(false);
      setImportFile(null);
      setImportPreview(null);
      refresh();
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-4">
      {/* Stats bar */}
      <div className="grid gap-3 grid-cols-2 md:grid-cols-6">
        {[
          ["Total", stats.total],
          ["Published", stats.published],
          ["Draft", stats.draft],
          ["Needs Review", stats.needsReview],
          ["Top 30", `${stats.featured}/30`],
          ["Deleted", stats.deleted],
        ].map(([label, val]) => (
          <Card key={String(label)}>
            <CardContent className="p-3">
              <div className="text-xs text-muted-foreground">{label}</div>
              <div className="mt-0.5 text-xl font-semibold">{val}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="all">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="all">All Products</TabsTrigger>
            <TabsTrigger value="review">Needs Review ({stats.needsReview})</TabsTrigger>
            <TabsTrigger value="featured">Top 30 Featured</TabsTrigger>
            <TabsTrigger value="seo">Category &amp; State SEO</TabsTrigger>
          </TabsList>

          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => setImportOpen(true)} disabled={!isAdmin}>
              <Upload className="mr-1.5 h-3.5 w-3.5" /> Import
            </Button>
            <Button size="sm" variant="outline" asChild>
              <a href="/api/admin/catalogue/export?format=csv" download>
                <Download className="mr-1.5 h-3.5 w-3.5" /> CSV
              </a>
            </Button>
            <Button size="sm" variant="outline" asChild>
              <a href="/api/admin/catalogue/export?format=xlsx" download>
                <Download className="mr-1.5 h-3.5 w-3.5" /> Excel
              </a>
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setEditing(null);
                setDialogOpen(true);
              }}
            >
              <Plus className="mr-1.5 h-3.5 w-3.5" /> Add Product
            </Button>
          </div>
        </div>

        {/* Tab 1: All Products */}
        <TabsContent value="all" className="mt-4">
          <Card>
            <CardHeader className="space-y-3 pb-3">
              <div className="grid gap-2 md:grid-cols-[1fr_200px_180px_auto]">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    className="pl-8"
                    placeholder="Search code, name, generic, composition..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        setPage(1);
                        refresh({ page: 1, search: e.currentTarget.value });
                      }
                    }}
                  />
                </div>
                <select
                  className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setPage(1);
                    refresh({ page: 1, category: e.target.value });
                  }}
                >
                  <option value="all">All categories</option>
                  {CATALOGUE_CATEGORIES.map((c) => (
                    <option key={c.slug} value={c.slug}>{c.name}</option>
                  ))}
                </select>
                <select
                  className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                  value={statusFilter}
                  onChange={(e) => {
                    const st = e.target.value as any;
                    setStatusFilter(st);
                    setPage(1);
                    refresh({ page: 1, status: st });
                  }}
                >
                  <option value="all">All active</option>
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                  <option value="deleted">Deleted</option>
                </select>
                <Button variant="outline" onClick={() => { setPage(1); refresh({ page: 1 }); }}>
                  Apply
                </Button>
              </div>

              {selected.size > 0 && isAdmin ? (
                <div className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-xs">
                  <span className="font-medium">{selected.size} selected:</span>
                  {statusFilter === "deleted" ? (
                    <Button size="sm" variant="outline" onClick={() => handleBulk("restore")}>Restore</Button>
                  ) : (
                    <>
                      <Button size="sm" variant="outline" onClick={() => handleBulk("publish")}>Publish</Button>
                      <Button size="sm" variant="outline" onClick={() => handleBulk("unpublish")}>Unpublish</Button>
                      <Button size="sm" variant="destructive" onClick={() => handleBulk("delete")}>Delete</Button>
                    </>
                  )}
                </div>
              ) : null}
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-y bg-muted/30 text-xs">
                      <th className="p-3 w-10">
                        <Checkbox checked={allSelected} onCheckedChange={toggleAll} aria-label="Select all" />
                      </th>
                      <th className="p-3 text-left">Product</th>
                      <th className="p-3 text-left">Category</th>
                      <th className="p-3 text-left">Status</th>
                      <th className="p-3 text-left">Top 30</th>
                      <th className="p-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {loading ? (
                      <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">Loading...</td></tr>
                    ) : rows.length === 0 ? (
                      <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">No products found.</td></tr>
                    ) : (
                      rows.map((r) => (
                        <tr key={r.id} className="hover:bg-muted/20">
                          <td className="p-3">
                            <Checkbox
                              checked={Boolean(r.id && selected.has(r.id))}
                              onCheckedChange={() => r.id && toggleOne(r.id)}
                              aria-label={`Select ${r.name}`}
                            />
                          </td>
                          <td className="p-3 max-w-md">
                            <div className="font-medium">{r.name}</div>
                            <div className="text-xs text-muted-foreground font-mono">
                              {r.code || "—"} · {r.strength || "—"} · {r.dosage_form || "—"}
                            </div>
                          </td>
                          <td className="p-3 text-xs">{r.category_slug || "—"}</td>
                          <td className="p-3">
                            {r.deletedAt ? (
                              <Badge variant="destructive">Deleted</Badge>
                            ) : r.status === "ACTIVE" && r.show_on_website ? (
                              <Badge className="bg-emerald-600">Published</Badge>
                            ) : (
                              <div className="flex flex-col gap-1">
                                <Badge variant="secondary">Draft</Badge>
                                {r.draftReason ? (
                                  <span className="text-[10px] text-amber-700">{r.draftReason}</span>
                                ) : null}
                              </div>
                            )}
                          </td>
                          <td className="p-3">
                            {!r.deletedAt ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleToggleFeatured(r)}
                                className={r.featuredRank != null ? "text-amber-600" : "text-muted-foreground"}
                                title={r.featuredRank != null ? `Featured #${r.featuredRank}` : "Add to Top 30"}
                              >
                                <Star className={`h-4 w-4 ${r.featuredRank != null ? "fill-amber-500" : ""}`} />
                                {r.featuredRank != null ? <span className="ml-1 text-xs font-mono">#{r.featuredRank}</span> : null}
                              </Button>
                            ) : "—"}
                          </td>
                          <td className="p-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              {r.deletedAt ? (
                                <Button size="sm" variant="outline" onClick={() => r.id && handleRestore(r.id)} disabled={!isAdmin}>
                                  <RotateCcw className="mr-1 h-3.5 w-3.5" /> Restore
                                </Button>
                              ) : (
                                <>
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    onClick={() => {
                                      setEditing(r);
                                      setDialogOpen(true);
                                    }}
                                    aria-label="Edit"
                                  >
                                    <Pencil className="h-4 w-4" />
                                  </Button>
                                  <Button size="icon" variant="ghost" onClick={() => r.id && handleDuplicate(r.id)} aria-label="Duplicate">
                                    <Copy className="h-4 w-4" />
                                  </Button>
                                  {isAdmin ? (
                                    <Button size="icon" variant="ghost" onClick={() => setDeleteTarget(r)} aria-label="Delete">
                                      <Trash2 className="h-4 w-4 text-destructive" />
                                    </Button>
                                  ) : null}
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center justify-between border-t px-4 py-3 text-xs text-muted-foreground">
                <span>Showing page {page} of {totalPages} ({total} total)</span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={page <= 1}
                    onClick={() => {
                      const next = page - 1;
                      setPage(next);
                      refresh({ page: next });
                    }}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={page >= totalPages}
                    onClick={() => {
                      const next = page + 1;
                      setPage(next);
                      refresh({ page: next });
                    }}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 2: Needs Review */}
        <TabsContent value="review" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                Drafts Needing Review ({reviewRows.length})
              </CardTitle>
              <CardDescription>
                Repeated formulations and items requiring verification against approval letters. Publishing a <code>needs_verification</code> product requires ticking the confirmation checkbox.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {reviewRows.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">No draft items flagged for review.</p>
              ) : (
                reviewRows.map((row) => {
                  const needsVer = row.draftReason === "needs_verification";
                  const checked = Boolean(row.id && reviewVerified[row.id]);
                  return (
                    <div key={row.id} className="space-y-2 rounded-md border p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="font-medium text-sm">{row.name}</div>
                          <div className="text-xs font-mono text-muted-foreground">{row.code} · {row.category_slug}</div>
                          <p className="mt-1 text-xs text-muted-foreground">{row.composition}</p>
                        </div>
                        <Badge variant={needsVer ? "destructive" : "secondary"}>
                          {row.draftReason || "draft"}
                        </Badge>
                      </div>
                      {row.duplicateOf && row.duplicateOf.length > 0 ? (
                        <div className="text-xs text-muted-foreground">
                          Duplicate of: <span className="font-mono">{row.duplicateOf.join(", ")}</span>
                        </div>
                      ) : null}
                      {row.remarks ? (
                        <div className="text-xs text-amber-800">Internal note: {row.remarks}</div>
                      ) : null}
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                        {needsVer ? (
                          <label className="flex items-center gap-2 text-xs font-medium">
                            <Checkbox
                              checked={checked}
                              onCheckedChange={(v) =>
                                row.id && setReviewVerified((prev) => ({ ...prev, [row.id!]: Boolean(v) }))
                              }
                            />
                            <span>Verified against approval letter</span>
                          </label>
                        ) : (
                          <span className="text-xs text-muted-foreground">Confirm before publishing duplicate formulation.</span>
                        )}
                        <div className="flex gap-2">
                          <Button size="sm" variant="outline" onClick={() => { setEditing(row); setDialogOpen(true); }}>
                            Edit
                          </Button>
                          {isAdmin ? (
                            <Button
                              size="sm"
                              disabled={needsVer && !checked}
                              onClick={() => handlePublishReview(row)}
                            >
                              Publish
                            </Button>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 3: Top 30 Drag-to-Reorder */}
        <TabsContent value="featured" className="mt-4">
          <Card>
            <CardContent className="p-6">
              <TopFeaturedReorder key={featuredRows.map((r) => r.id).join(",")} initial={featuredRows} onChanged={refresh} />
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 4: Category & State SEO */}
        <TabsContent value="seo" className="mt-4">
          <Card>
            <CardContent className="p-6">
              <CategoryStateSeoTab
                initialCategories={initialCategoryContent}
                initialStates={initialStateContent}
                isAdmin={isAdmin}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Add / Edit modal */}
      <ProductFormDialog
        key={editing?.id || "new"}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initial={editing}
        isAdmin={isAdmin}
        onSaved={refresh}
      />

      {/* Soft delete confirmation */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Soft-delete product?</DialogTitle>
            <DialogDescription>
              &ldquo;{deleteTarget?.name}&rdquo; will be removed from the public site and moved to the Deleted filter. You can restore it anytime.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button variant="destructive" onClick={handleConfirmDelete}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Import Preview Modal */}
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Import Catalogue (.xlsx / .csv)</DialogTitle>
            <DialogDescription>
              Matches on <code>code</code> and normalised composition. Preview changes before applying — manual edits are never overwritten and drafts are never auto-published.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Input
              type="file"
              accept=".xlsx,.csv"
              onChange={(e) => {
                setImportFile(e.target.files?.[0] || null);
                setImportPreview(null);
              }}
            />
            {importPreview?.summary ? (
              <div className="rounded-md border bg-muted/30 p-3 text-xs space-y-1">
                <div>Total rows: <strong>{importPreview.summary.total}</strong></div>
                <div>Created: <strong>{importPreview.summary.created}</strong> · Updated: <strong>{importPreview.summary.updated}</strong> · Skipped: <strong>{importPreview.summary.skipped}</strong></div>
                <div>Published: {importPreview.summary.published} · Draft: {importPreview.summary.draft}</div>
              </div>
            ) : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setImportOpen(false)}>Cancel</Button>
            {!importPreview ? (
              <Button disabled={!importFile || importing} onClick={handlePreviewImport}>
                {importing ? "Scanning..." : "Preview Import"}
              </Button>
            ) : (
              <Button disabled={importing} onClick={handleApplyImport}>
                {importing ? "Importing..." : "Confirm Import"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
