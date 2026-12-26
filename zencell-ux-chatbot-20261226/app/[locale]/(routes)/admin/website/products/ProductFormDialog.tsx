"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ImagePlus, RefreshCw } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { CATALOGUE_CATEGORIES, PACKAGING_TYPES } from "@/lib/catalogue";
import { createCatalogueProduct, updateCatalogueProduct } from "@/actions/cms/catalogue";

export type AdminProductRow = {
  id?: string;
  code: string;
  name: string;
  slug: string;
  generic_name?: string | null;
  strength?: string | null;
  composition: string;
  dosage_form?: string | null;
  category_slug: string;
  packaging?: string | null;
  veterinary: boolean;
  exportOnly: boolean;
  manufacturer?: string | null;
  licenceRef?: string | null;
  approvalDate?: string | null;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  show_on_website?: boolean;
  draftReason?: string | null;
  duplicateOf?: string[];
  featuredRank?: number | null;
  image?: string | null;
  brand_name?: string | null;
  pack_size?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  short_description?: string | null;
  remarks?: string | null;
  verifiedAgainstApproval?: boolean;
  deletedAt?: string | null;
};

const EMPTY_FORM: AdminProductRow = {
  code: "",
  name: "",
  slug: "",
  generic_name: "",
  strength: "",
  composition: "",
  dosage_form: "",
  category_slug: "tablets",
  packaging: "alu-alu-strip-box",
  veterinary: false,
  exportOnly: false,
  manufacturer: "",
  licenceRef: "",
  approvalDate: "",
  status: "DRAFT",
  draftReason: "",
  duplicateOf: [],
  featuredRank: null,
  image: "",
  brand_name: "",
  pack_size: "",
  seoTitle: "",
  seoDescription: "",
  short_description: "",
  remarks: "",
  verifiedAgainstApproval: false,
};

export function ProductFormDialog({
  open,
  onOpenChange,
  initial,
  isAdmin,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial: AdminProductRow | null;
  isAdmin: boolean;
  onSaved: () => void;
}) {
  const isEdit = Boolean(initial?.id);
  const [form, setForm] = useState<AdminProductRow>(() =>
    initial
      ? {
          ...EMPTY_FORM,
          ...initial,
          generic_name: initial.generic_name ?? "",
          strength: initial.strength ?? "",
          dosage_form: initial.dosage_form ?? "",
          manufacturer: initial.manufacturer ?? "",
          licenceRef: initial.licenceRef ?? "",
          approvalDate: initial.approvalDate ?? "",
          image: initial.image ?? "",
          brand_name: initial.brand_name ?? "",
          pack_size: initial.pack_size ?? "",
          seoTitle: initial.seoTitle ?? "",
          seoDescription: initial.seoDescription ?? "",
          short_description: initial.short_description ?? "",
          remarks: initial.remarks ?? "",
          status: initial.status === "ACTIVE" ? "ACTIVE" : "DRAFT",
          verifiedAgainstApproval: Boolean(initial.verifiedAgainstApproval),
        }
      : { ...EMPTY_FORM }
  );
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  const set = <K extends keyof AdminProductRow>(key: K, value: AdminProductRow[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const needsVerification = form.draftReason === "needs_verification";

  const handleUploadImage = async (file: File) => {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.set("file", file);
      fd.set("alt_en", `${form.name || form.code || "Product"} packaging`);
      const res = await fetch("/api/admin/media/upload", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.data?.url) {
        toast.error(data?.error || "Image upload failed");
        return;
      }
      set("image", data.data.url);
      toast.success("Image uploaded — click Save to persist");
    } catch {
      toast.error("Image upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleRegenerate = async () => {
    if (!form.id) return;
    setRegenerating(true);
    try {
      const res = await fetch("/api/admin/catalogue/regenerate-mockup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: form.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        toast.error(data?.error || "Failed to regenerate mock-up");
        return;
      }
      if (data.image) set("image", data.image);
      toast.success(data.message || "Mock-up refreshed");
    } catch {
      toast.error("Failed to regenerate mock-up");
    } finally {
      setRegenerating(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.status === "ACTIVE" && needsVerification && !form.verifiedAgainstApproval) {
      toast.error('Please tick "Verified against approval letter" before publishing.');
      return;
    }
    setSaving(true);
    const payload = {
      id: form.id,
      code: form.code,
      name: form.name,
      slug: form.slug,
      generic_name: form.generic_name || null,
      strength: form.strength || null,
      composition: form.composition,
      dosage_form: form.dosage_form || null,
      category_slug: form.category_slug as any,
      packaging: (form.packaging || null) as any,
      veterinary: Boolean(form.veterinary),
      exportOnly: Boolean(form.exportOnly),
      manufacturer: form.manufacturer || null,
      licenceRef: form.licenceRef || null,
      approvalDate: form.approvalDate || null,
      status: (form.status === "ACTIVE" ? "ACTIVE" : "DRAFT") as "ACTIVE" | "DRAFT",
      draftReason: form.draftReason || null,
      duplicateOf: form.duplicateOf || [],
      featuredRank: form.featuredRank ? Number(form.featuredRank) : null,
      image: form.image || null,
      brand_name: form.brand_name || null,
      pack_size: form.pack_size || null,
      seoTitle: form.seoTitle || null,
      seoDescription: form.seoDescription || null,
      short_description: form.short_description || null,
      remarks: form.remarks || null,
      verifiedAgainstApproval: Boolean(form.verifiedAgainstApproval),
    };
    const res = isEdit
      ? await updateCatalogueProduct(payload)
      : await createCatalogueProduct(payload);
    setSaving(false);
    if ((res as any)?.error) {
      toast.error((res as any).error);
      return;
    }
    toast.success(isEdit ? "Product updated" : "Product created");
    onSaved();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? `Edit Product — ${form.code || form.name}` : "Add New Product"}</DialogTitle>
          <DialogDescription>
            Manual edits are protected from being overwritten by repeatable imports. Internal remarks never appear publicly.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="space-y-1 text-sm">
              <span className="font-medium">Code *</span>
              <Input required value={form.code} onChange={(e) => set("code", e.target.value)} placeholder="ZC-TAB-001" />
            </label>
            <label className="space-y-1 text-sm sm:col-span-2">
              <span className="font-medium">Product Name *</span>
              <Input required value={form.name} onChange={(e) => set("name", e.target.value)} />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="space-y-1 text-sm sm:col-span-2">
              <span className="font-medium">URL Slug *</span>
              <Input required value={form.slug} onChange={(e) => set("slug", e.target.value)} placeholder="product-slug" />
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-medium">Category *</span>
              <select
                value={form.category_slug}
                onChange={(e) => set("category_slug", e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {CATALOGUE_CATEGORIES.map((c) => (
                  <option key={c.slug} value={c.slug}>{c.name}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="space-y-1 text-sm">
              <span className="font-medium">Generic</span>
              <Input value={form.generic_name ?? ""} onChange={(e) => set("generic_name", e.target.value)} />
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-medium">Strength</span>
              <Input value={form.strength ?? ""} onChange={(e) => set("strength", e.target.value)} />
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-medium">Dosage Form</span>
              <Input value={form.dosage_form ?? ""} onChange={(e) => set("dosage_form", e.target.value)} />
            </label>
          </div>

          <label className="block space-y-1 text-sm">
            <span className="font-medium">Composition (exact text from approval) *</span>
            <Textarea required rows={3} value={form.composition} onChange={(e) => set("composition", e.target.value)} />
          </label>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="space-y-1 text-sm">
              <span className="font-medium">Packaging</span>
              <select
                value={form.packaging ?? ""}
                onChange={(e) => set("packaging", e.target.value || null)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">None</option>
                {PACKAGING_TYPES.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-medium">Brand Name (leave empty unless confirmed)</span>
              <Input value={form.brand_name ?? ""} onChange={(e) => set("brand_name", e.target.value)} />
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-medium">Pack Size (leave empty unless confirmed)</span>
              <Input value={form.pack_size ?? ""} onChange={(e) => set("pack_size", e.target.value)} />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="space-y-1 text-sm">
              <span className="font-medium">Manufacturer</span>
              <Input value={form.manufacturer ?? ""} onChange={(e) => set("manufacturer", e.target.value)} />
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-medium">Licence Ref</span>
              <Input value={form.licenceRef ?? ""} onChange={(e) => set("licenceRef", e.target.value)} />
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-medium">Approval Date</span>
              <Input type="date" value={form.approvalDate ?? ""} onChange={(e) => set("approvalDate", e.target.value)} />
            </label>
          </div>

          <div className="flex flex-wrap gap-6 rounded-md border bg-muted/20 p-3 text-sm">
            <label className="flex items-center gap-2">
              <Checkbox checked={form.veterinary} onCheckedChange={(v) => set("veterinary", Boolean(v))} />
              <span>Veterinary</span>
            </label>
            <label className="flex items-center gap-2">
              <Checkbox checked={form.exportOnly} onCheckedChange={(v) => set("exportOnly", Boolean(v))} />
              <span>Export Only</span>
            </label>
            <label className="flex items-center gap-2">
              <span className="font-medium">Status:</span>
              <select
                value={form.status}
                onChange={(e) => set("status", e.target.value as "DRAFT" | "ACTIVE")}
                disabled={!isAdmin}
                className="h-8 rounded-md border border-input bg-background px-2 text-xs"
              >
                <option value="DRAFT">Draft</option>
                <option value="ACTIVE">Published</option>
              </select>
            </label>
          </div>

          {needsVerification ? (
            <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
              <p className="font-medium">Draft reason: Needs verification</p>
              <label className="mt-2 flex items-center gap-2">
                <Checkbox
                  checked={Boolean(form.verifiedAgainstApproval)}
                  onCheckedChange={(v) => set("verifiedAgainstApproval", Boolean(v))}
                />
                <span>Verified against approval letter (required to publish)</span>
              </label>
            </div>
          ) : null}

          <div className="space-y-2 rounded-md border p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label className="text-sm font-medium">Product Image / Packaging Mock-up</Label>
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs hover:bg-muted">
                  <ImagePlus className="h-3.5 w-3.5" />
                  <span>{uploading ? "Uploading..." : "Replace image"}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    disabled={uploading}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadImage(f);
                    }}
                  />
                </label>
                {isEdit ? (
                  <Button type="button" size="sm" variant="outline" onClick={handleRegenerate} disabled={regenerating}>
                    <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${regenerating ? "animate-spin" : ""}`} />
                    Regenerate mock-up
                  </Button>
                ) : null}
              </div>
            </div>
            <Input value={form.image ?? ""} onChange={(e) => set("image", e.target.value)} placeholder="/products/zc-tab-001.webp" />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-sm">
              <span className="font-medium">SEO Title</span>
              <Input value={form.seoTitle ?? ""} onChange={(e) => set("seoTitle", e.target.value)} />
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-medium">Short Description</span>
              <Input value={form.short_description ?? ""} onChange={(e) => set("short_description", e.target.value)} />
            </label>
          </div>
          <label className="block space-y-1 text-sm">
            <span className="font-medium">SEO Description</span>
            <Textarea rows={2} value={form.seoDescription ?? ""} onChange={(e) => set("seoDescription", e.target.value)} />
          </label>

          <label className="block space-y-1 text-sm">
            <span className="font-medium text-amber-800">Internal Remarks (admin only — never shown publicly)</span>
            <Textarea rows={2} value={form.remarks ?? ""} onChange={(e) => set("remarks", e.target.value)} />
          </label>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving..." : isEdit ? "Save changes" : "Create product"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
