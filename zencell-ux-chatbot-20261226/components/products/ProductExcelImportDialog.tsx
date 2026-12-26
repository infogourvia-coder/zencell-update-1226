"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Eye, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  importProducts,
  type ProductImportResult,
} from "@/actions/crm/products/import-products";

export function ProductExcelImportDialog({
  triggerLabel = "Import Excel / CSV",
}: {
  triggerLabel?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [duplicateMode, setDuplicateMode] = useState<"skip" | "update">("skip");
  const [autoCreateCategories, setAutoCreateCategories] = useState(true);
  const [busy, setBusy] = useState(false);
  const [previewResult, setPreviewResult] = useState<ProductImportResult | null>(null);
  const [finalResult, setFinalResult] = useState<ProductImportResult | null>(null);

  const run = async (previewOnly: boolean) => {
    if (!file) {
      toast.error("Please select an .xlsx or .csv file");
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      fd.set("file", file);
      fd.set("duplicateMode", duplicateMode);
      fd.set("autoCreateCategories", String(autoCreateCategories));
      fd.set("previewOnly", String(previewOnly));
      const res = await importProducts(fd);
      if (previewOnly) {
        setPreviewResult(res);
        setFinalResult(null);
      } else {
        setFinalResult(res);
        setPreviewResult(null);
        toast.success(
          `Import complete: ${res.imported} added, ${res.updated} updated, ${res.skipped} skipped.`
        );
        router.refresh();
      }
    } catch (err: any) {
      toast.error(err?.message || "Product import failed");
    } finally {
      setBusy(false);
    }
  };

  const activeResult = finalResult ?? previewResult;

  return (
    <Dialog open={open} onOpenChange={(v) => !busy && setOpen(v)}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          <Upload className="mr-2 h-4 w-4" />
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Import Products from Excel / CSV</DialogTitle>
          <DialogDescription>
            Max 500 rows, 5MB. Preview rows and fix errors before saving. Blank cells never overwrite existing data.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/30 p-3">
            <span className="text-xs text-muted-foreground">
              Download the standard 21-column Excel template:
            </span>
            <Button type="button" variant="secondary" size="sm" asChild>
              <a href="/api/crm/products/template" download>
                <Download className="mr-2 h-3.5 w-3.5" />
                Download template (.xlsx)
              </a>
            </Button>
          </div>

          <input
            type="file"
            accept=".xlsx,.csv"
            disabled={busy}
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              setPreviewResult(null);
              setFinalResult(null);
            }}
            className="block w-full text-sm file:mr-3 file:rounded-md file:border file:border-input file:bg-background file:px-3 file:py-1.5 file:text-sm file:font-medium"
          />

          <div className="grid gap-3 sm:grid-cols-2 rounded-md border p-3">
            <div className="space-y-1">
              <Label className="text-xs">When SKU already exists</Label>
              <select
                value={duplicateMode}
                onChange={(e) => setDuplicateMode(e.target.value as "skip" | "update")}
                disabled={busy}
                className="flex h-9 w-full rounded-md border bg-background px-2.5 text-sm"
              >
                <option value="skip">Skip existing SKU</option>
                <option value="update">Update existing (keep blanks)</option>
              </select>
            </div>
            <div className="flex items-center gap-2 pt-4">
              <Checkbox
                id="auto-create-categories"
                checked={autoCreateCategories}
                onCheckedChange={(v) => setAutoCreateCategories(Boolean(v))}
                disabled={busy}
              />
              <Label htmlFor="auto-create-categories" className="text-xs font-normal">
                Auto-create unknown categories
              </Label>
            </div>
          </div>

          {activeResult ? (
            <div className="space-y-3 rounded-md border p-3 text-sm">
              <p className="font-semibold">
                {finalResult ? "Saved:" : "Preview:"} {activeResult.imported} new ·{" "}
                {activeResult.updated} update · {activeResult.skipped} error/skipped
              </p>

              {activeResult.issues?.length > 0 ? (
                <div className="max-h-40 overflow-y-auto rounded border border-red-200 bg-red-50/50 p-2">
                  <p className="mb-1 text-xs font-semibold text-red-800">
                    Errors (row &amp; column):
                  </p>
                  <ul className="space-y-1 text-xs text-red-700">
                    {activeResult.issues.map((iss, idx) => (
                      <li key={idx}>
                        Row {iss.row} — <code>{iss.column}</code>: {iss.message}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {previewResult?.preview && previewResult.preview.length > 0 ? (
                <div className="max-h-48 overflow-y-auto rounded border">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b bg-muted/40 text-left">
                        <th className="p-1.5">Row</th>
                        <th className="p-1.5">Action</th>
                        <th className="p-1.5">SKU</th>
                        <th className="p-1.5">Name</th>
                        <th className="p-1.5">Website</th>
                      </tr>
                    </thead>
                    <tbody>
                      {previewResult.preview.slice(0, 50).map((p) => (
                        <tr key={`${p.row}-${p.sku}`} className="border-b last:border-b-0">
                          <td className="p-1.5">{p.row}</td>
                          <td className="p-1.5 capitalize">{p.action}</td>
                          <td className="p-1.5 font-mono">{p.sku || "—"}</td>
                          <td className="p-1.5">{p.name}</td>
                          <td className="p-1.5">{p.showOnWebsite ? "Publish" : "Draft"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {previewResult.preview.length > 50 ? (
                    <p className="p-2 text-[11px] text-muted-foreground">
                      Showing first 50 of {previewResult.preview.length} valid rows.
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        <DialogFooter className="flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>
            Close
          </Button>
          <Button type="button" variant="secondary" onClick={() => run(true)} disabled={busy || !file}>
            <Eye className="mr-2 h-4 w-4" />
            {busy ? "Checking..." : "Preview"}
          </Button>
          <Button type="button" onClick={() => run(false)} disabled={busy || !file}>
            <Upload className="mr-2 h-4 w-4" />
            {busy ? "Importing..." : "Import products"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
