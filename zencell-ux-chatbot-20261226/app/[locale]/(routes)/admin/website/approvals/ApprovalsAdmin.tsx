"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  PauseCircle,
  PlayCircle,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  bulkUpdateApprovalsStatus,
  deleteApproval,
  importApprovalsFromSpreadsheet,
  upsertApproval,
} from "@/actions/cms/approvals";
import {
  APPROVAL_EXCEL_TEMPLATE_COLUMNS,
  type ParsedApprovalImportRow,
} from "@/lib/approvals";

type ApprovalAdminRow = {
  id: string;
  product_code?: string | null;
  product_name?: string | null;
  brand_name?: string | null;
  generic_name?: string | null;
  category: string;
  category_label: string | null;
  composition: string;
  strength: string | null;
  form: string | null;
  pack_size: string | null;
  manufacturer?: string | null;
  mfg_licence_ref?: string | null;
  approval_ref: string | null;
  approval_date?: string | null;
  validity_date?: string | null;
  approval_status: string | null;
  is_active?: boolean;
  hold_reason?: string | null;
  rejection_reason?: string | null;
  notes: string | null;
  publish_status: "DRAFT" | "PUBLISHED";
  owner_verified: boolean;
};

type ImportLogRow = {
  id: string;
  filename: string;
  uploaded_at: string;
  total_rows: number;
  valid_rows: number;
  duplicate_rows: number;
  invalid_rows: number;
  imported_rows: number;
  failed_rows: number;
  status: string;
};

const EMPTY_FORM = {
  id: undefined as string | undefined,
  product_code: "",
  product_name: "",
  brand_name: "",
  generic_name: "",
  category: "tablet",
  category_label: "",
  composition: "",
  strength: "",
  form: "",
  pack_size: "",
  manufacturer: "",
  mfg_licence_ref: "",
  approval_ref: "",
  approval_status: "PENDING",
  notes: "",
  publish_status: "DRAFT" as "DRAFT" | "PUBLISHED",
  owner_verified: false,
};

function downloadErrorCsv(errors: Array<{ rowNumber: number; column: string; message: string }>) {
  const header = "Row,Column,Error Message\n";
  const body = errors
    .map(
      (e) =>
        `${e.rowNumber},"${(e.column || "").replace(/"/g, '""')}","${(e.message || "").replace(/"/g, '""')}"`
    )
    .join("\n");
  const blob = new Blob([header + body], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "zencell-approval-import-errors.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export function ApprovalsAdmin({
  initial,
  importLogs = [],
  isAdmin,
  migrationRequired,
}: {
  initial: ApprovalAdminRow[];
  importLogs?: ImportLogRow[];
  isAdmin: boolean;
  migrationRequired: boolean;
}) {
  const router = useRouter();
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  // Saved rows multi-select & bulk action state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkReason, setBulkReason] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);

  // Excel import state
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<{
    summary: {
      total: number;
      valid: number;
      duplicates: number;
      invalid: number;
      existing: number;
      review: number;
    };
    errors: Array<{ rowNumber: number; column: string; message: string }>;
    allRows: ParsedApprovalImportRow[];
  } | null>(null);
  const [selectedImportRows, setSelectedImportRows] = useState<Set<number>>(new Set());
  const [importing, setImporting] = useState(false);
  const [lastErrors, setLastErrors] = useState<
    Array<{ rowNumber: number; column: string; message: string }>
  >([]);

  const allSavedSelected =
    initial.length > 0 && selectedIds.size === initial.length;

  const toggleAllSaved = (checked: boolean) => {
    if (checked) {
      setSelectedIds(new Set(initial.map((r) => r.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const toggleOneSaved = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const runBulk = async (action: "APPROVE" | "REJECT" | "HOLD" | "ACTIVATE") => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    if ((action === "REJECT" || action === "HOLD") && !bulkReason.trim()) {
      toast.error(`Enter a reason for bulk ${action.toLowerCase()}.`);
      return;
    }
    setBulkBusy(true);
    try {
      const res = (await bulkUpdateApprovalsStatus({
        ids,
        action,
        reason: bulkReason,
      })) as any;
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      toast.success(
        `Updated ${res.updated} record(s)${res.skipped ? ` (${res.skipped} skipped — unverified/invalid)` : ""}.`
      );
      setSelectedIds(new Set());
      setBulkReason("");
      router.refresh();
    } finally {
      setBulkBusy(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    const res = await upsertApproval(form);
    setSaving(false);
    if ((res as any)?.error) {
      toast.error((res as any).error);
      return;
    }
    toast.success(form.id ? "Approval entry updated" : "Approval entry saved");
    setForm(EMPTY_FORM);
    router.refresh();
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this approval entry?")) return;
    const res = await deleteApproval(id);
    if ((res as any)?.error) {
      toast.error((res as any).error);
      return;
    }
    toast.success("Deleted");
    router.refresh();
  };

  const handleImport = async (previewOnly: boolean) => {
    if (!file) return;
    setImporting(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("previewOnly", String(previewOnly));
      if (!previewOnly && selectedImportRows.size > 0) {
        fd.append("selectedRows", Array.from(selectedImportRows).join(","));
      }
      const res = (await importApprovalsFromSpreadsheet(fd)) as any;
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      if (previewOnly) {
        const allRows: ParsedApprovalImportRow[] = res.allRows || [];
        const autoSelect = new Set(
          allRows
            .filter((r) => r.classification === "VALID" || r.classification === "REVIEW")
            .map((r) => r.rowNumber)
        );
        setSelectedImportRows(autoSelect);
        setPreview({
          summary: res.summary || {
            total: allRows.length,
            valid: res.validCount ?? 0,
            duplicates: 0,
            invalid: (res.errors || []).length,
            existing: 0,
            review: 0,
          },
          errors: res.errors || [],
          allRows,
        });
        toast.info(
          `Preview ready: ${res.summary?.valid ?? res.validCount} valid, ${res.summary?.duplicates ?? 0} duplicates, ${res.summary?.invalid ?? 0} invalid.`
        );
      } else {
        setLastErrors(res.errors || []);
        toast.success(
          `Imported ${res.imported} record(s) as DRAFT (unverified). ${res.failed ? `${res.failed} failed/skipped.` : ""}`
        );
        setPreview(null);
        setSelectedImportRows(new Set());
        setFile(null);
        router.refresh();
      }
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {migrationRequired ? (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          The <code>web_Approvals</code> table migration has not been applied yet. Public pages safely show &quot;List on request&quot; until deployed.
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Manual Entry Form */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">
              {form.id ? "Edit Approval Entry" : "Add Approval Entry"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Product Code / SKU</Label>
                <Input
                  value={form.product_code}
                  onChange={(e) => setForm({ ...form, product_code: e.target.value })}
                  placeholder="ZC-TAB-001"
                />
              </div>
              <div>
                <Label>Product Name</Label>
                <Input
                  value={form.product_name}
                  onChange={(e) => setForm({ ...form, product_name: e.target.value })}
                  placeholder="Paracetamol 650mg Tablets"
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Category slug</Label>
                <Input
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  placeholder="tablet, capsule, ointment, veterinary"
                />
              </div>
              <div>
                <Label>Brand Name</Label>
                <Input
                  value={form.brand_name}
                  onChange={(e) => setForm({ ...form, brand_name: e.target.value })}
                />
              </div>
            </div>
            <div>
              <Label>Composition *</Label>
              <Input
                value={form.composition}
                onChange={(e) => setForm({ ...form, composition: e.target.value })}
                placeholder="Enter verified composition"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <Label>Strength</Label>
                <Input
                  value={form.strength}
                  onChange={(e) => setForm({ ...form, strength: e.target.value })}
                />
              </div>
              <div>
                <Label>Dosage Form</Label>
                <Input
                  value={form.form}
                  onChange={(e) => setForm({ ...form, form: e.target.value })}
                />
              </div>
              <div>
                <Label>Pack Size</Label>
                <Input
                  value={form.pack_size}
                  onChange={(e) => setForm({ ...form, pack_size: e.target.value })}
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Manufacturer</Label>
                <Input
                  value={form.manufacturer}
                  onChange={(e) => setForm({ ...form, manufacturer: e.target.value })}
                />
              </div>
              <div>
                <Label>Mfg Licence Ref</Label>
                <Input
                  value={form.mfg_licence_ref}
                  onChange={(e) => setForm({ ...form, mfg_licence_ref: e.target.value })}
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Approval Reference</Label>
                <Input
                  value={form.approval_ref}
                  onChange={(e) => setForm({ ...form, approval_ref: e.target.value })}
                />
              </div>
              <div>
                <Label>Approval Status</Label>
                <select
                  className="flex h-9 w-full rounded-md border bg-background px-2 text-sm"
                  value={form.approval_status}
                  onChange={(e) => setForm({ ...form, approval_status: e.target.value })}
                >
                  <option value="PENDING">PENDING</option>
                  <option value="APPROVED">APPROVED</option>
                  <option value="ON_HOLD">ON_HOLD</option>
                  <option value="REJECTED">REJECTED</option>
                  <option value="DRAFT">DRAFT</option>
                </select>
              </div>
            </div>
            {isAdmin ? (
              <div className="flex flex-wrap gap-6 pt-1">
                <label className="flex items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={form.owner_verified}
                    onChange={(e) => setForm({ ...form, owner_verified: e.target.checked })}
                  />
                  Owner verified
                </label>
                <label className="flex items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={form.publish_status === "PUBLISHED"}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        publish_status: e.target.checked ? "PUBLISHED" : "DRAFT",
                      })
                    }
                  />
                  Published (LIVE only when verified)
                </label>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Saved as Draft. Only administrators can verify and publish entries.
              </p>
            )}
            <div className="flex gap-2 pt-2">
              <Button disabled={saving || !form.composition.trim()} onClick={handleSave}>
                {saving ? "Saving..." : form.id ? "Update Entry" : "Save Entry"}
              </Button>
              {form.id ? (
                <Button variant="outline" onClick={() => setForm(EMPTY_FORM)}>
                  Cancel
                </Button>
              ) : null}
            </div>
          </CardContent>
        </Card>

        {/* Bulk Excel Import Card */}
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-lg">Bulk Excel Import (.xlsx / .csv)</CardTitle>
            <Button size="sm" variant="secondary" asChild>
              <a href="/api/crm/approvals/template" download>
                <Download className="mr-1.5 h-4 w-4" />
                Download Excel Template
              </a>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="text-xs text-muted-foreground">
              Official 15-column template:{" "}
              <span className="font-mono">{APPROVAL_EXCEL_TEMPLATE_COLUMNS.join(", ")}</span>.
              Imported rows ALWAYS start as <strong>DRAFT &amp; unverified</strong> — invalid rows never go LIVE automatically.
            </p>
            <Input
              type="file"
              accept=".xlsx,.csv"
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setPreview(null);
                setSelectedImportRows(new Set());
              }}
            />
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                disabled={!file || importing}
                onClick={() => handleImport(true)}
              >
                <FileSpreadsheet className="mr-1.5 h-4 w-4" />
                Validate &amp; Preview
              </Button>
              <Button
                disabled={!file || !preview || selectedImportRows.size === 0 || importing}
                onClick={() => handleImport(false)}
              >
                {importing
                  ? "Importing..."
                  : `Confirm Import (${selectedImportRows.size} selected)`}
              </Button>
              {lastErrors.length > 0 ? (
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => downloadErrorCsv(lastErrors)}
                >
                  <Download className="mr-1 h-3.5 w-3.5" />
                  Download Error Report
                </Button>
              ) : null}
            </div>

            {preview ? (
              <div className="space-y-3 rounded-md border bg-muted/20 p-3 text-xs">
                <div className="flex flex-wrap gap-2 font-semibold">
                  <Badge variant="outline">Total: {preview.summary.total}</Badge>
                  <Badge className="bg-emerald-600 text-white">Valid: {preview.summary.valid}</Badge>
                  <Badge variant="secondary">Review: {preview.summary.review}</Badge>
                  <Badge className="bg-amber-600 text-white">Duplicates: {preview.summary.duplicates}</Badge>
                  <Badge variant="secondary">Existing: {preview.summary.existing}</Badge>
                  <Badge variant="destructive">Invalid: {preview.summary.invalid}</Badge>
                </div>

                {preview.errors.length > 0 ? (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-red-800">
                        Validation issues ({preview.errors.length})
                      </span>
                      <button
                        type="button"
                        className="underline text-red-700"
                        onClick={() => downloadErrorCsv(preview.errors)}
                      >
                        Download errors CSV
                      </button>
                    </div>
                    <ul className="max-h-24 overflow-y-auto list-disc pl-4 text-red-700">
                      {preview.errors.slice(0, 10).map((err, i) => (
                        <li key={i}>
                          Row {err.rowNumber} ({err.column}): {err.message}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <div className="max-h-56 overflow-y-auto rounded border bg-white">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="p-1.5 w-8">
                          <Checkbox
                            checked={
                              preview.allRows.filter(
                                (r) => r.classification === "VALID" || r.classification === "REVIEW"
                              ).length > 0 &&
                              selectedImportRows.size ===
                                preview.allRows.filter(
                                  (r) => r.classification === "VALID" || r.classification === "REVIEW"
                                ).length
                            }
                            onCheckedChange={(v) => {
                              if (v) {
                                setSelectedImportRows(
                                  new Set(
                                    preview.allRows
                                      .filter((r) => r.classification === "VALID" || r.classification === "REVIEW")
                                      .map((r) => r.rowNumber)
                                  )
                                );
                              } else {
                                setSelectedImportRows(new Set());
                              }
                            }}
                          />
                        </th>
                        <th className="p-1.5">Row</th>
                        <th className="p-1.5">Status</th>
                        <th className="p-1.5">Code</th>
                        <th className="p-1.5">Composition</th>
                        <th className="p-1.5">Notes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {preview.allRows.slice(0, 100).map((r) => {
                        const canSelect =
                          r.classification === "VALID" || r.classification === "REVIEW";
                        return (
                          <tr key={r.rowNumber} className="border-t">
                            <td className="p-1.5">
                              <Checkbox
                                disabled={!canSelect}
                                checked={selectedImportRows.has(r.rowNumber)}
                                onCheckedChange={(v) => {
                                  setSelectedImportRows((prev) => {
                                    const next = new Set(prev);
                                    if (v) next.add(r.rowNumber);
                                    else next.delete(r.rowNumber);
                                    return next;
                                  });
                                }}
                              />
                            </td>
                            <td className="p-1.5">{r.rowNumber}</td>
                            <td className="p-1.5">
                              <Badge
                                variant={
                                  r.classification === "INVALID" || r.classification === "DUPLICATE"
                                    ? "destructive"
                                    : r.classification === "EXISTING"
                                    ? "secondary"
                                    : "default"
                                }
                                className="text-[10px]"
                              >
                                {r.classification}
                              </Badge>
                            </td>
                            <td className="p-1.5 font-mono">{r.product_code || "—"}</td>
                            <td className="p-1.5">{r.composition || "—"}</td>
                            <td className="p-1.5 text-red-700">
                              {(r.issues || []).join("; ") || "Ready"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {/* Saved Entries Table with SELECT ALL + Bulk Actions */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle className="text-lg">
            Product Approval List ({initial.length})
          </CardTitle>
          {isAdmin && selectedIds.size > 0 ? (
            <div className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/40 p-2">
              <span className="text-xs font-semibold">
                {selectedIds.size} selected
              </span>
              <Input
                className="h-8 w-44 text-xs"
                placeholder="Reason (for Reject/Hold)"
                value={bulkReason}
                onChange={(e) => setBulkReason(e.target.value)}
                disabled={bulkBusy}
              />
              <Button
                size="sm"
                className="bg-emerald-600 text-white hover:bg-emerald-700"
                disabled={bulkBusy}
                onClick={() => runBulk("APPROVE")}
              >
                <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                Bulk Approve
              </Button>
              <Button
                size="sm"
                variant="destructive"
                disabled={bulkBusy}
                onClick={() => runBulk("REJECT")}
              >
                <XCircle className="mr-1 h-3.5 w-3.5" />
                Bulk Reject
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="border-amber-300 text-amber-800"
                disabled={bulkBusy}
                onClick={() => runBulk("HOLD")}
              >
                <PauseCircle className="mr-1 h-3.5 w-3.5" />
                Bulk Hold
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={bulkBusy}
                onClick={() => runBulk("ACTIVATE")}
              >
                <PlayCircle className="mr-1 h-3.5 w-3.5" />
                Bulk Activate (Live)
              </Button>
            </div>
          ) : null}
        </CardHeader>
        <CardContent>
          {initial.length === 0 ? (
            <p className="text-sm text-muted-foreground">No approval entries yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b text-xs uppercase text-muted-foreground">
                    <th className="pb-2 pr-3 w-8">
                      <Checkbox
                        aria-label="Select all products"
                        checked={allSavedSelected}
                        onCheckedChange={(v) => toggleAllSaved(Boolean(v))}
                      />
                    </th>
                    <th className="pb-2 pr-3">Code</th>
                    <th className="pb-2 pr-3">Category</th>
                    <th className="pb-2 pr-3">Composition</th>
                    <th className="pb-2 pr-3">Strength</th>
                    <th className="pb-2 pr-3">Ref</th>
                    <th className="pb-2 pr-3">Status / Live</th>
                    <th className="pb-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {initial.map((row) => (
                    <tr key={row.id}>
                      <td className="py-2 pr-3">
                        <Checkbox
                          aria-label={`Select ${row.composition}`}
                          checked={selectedIds.has(row.id)}
                          onCheckedChange={(v) => toggleOneSaved(row.id, Boolean(v))}
                        />
                      </td>
                      <td className="py-2 pr-3 font-mono text-xs">
                        {row.product_code || "—"}
                      </td>
                      <td className="py-2 pr-3 font-medium">
                        {row.category_label || row.category}
                      </td>
                      <td className="py-2 pr-3">{row.composition}</td>
                      <td className="py-2 pr-3">{row.strength || "—"}</td>
                      <td className="py-2 pr-3 font-mono text-xs">
                        {row.approval_ref || "—"}
                      </td>
                      <td className="py-2 pr-3">
                        <div className="flex flex-wrap gap-1">
                          <Badge
                            variant={
                              row.approval_status === "REJECTED" ||
                              row.approval_status === "ON_HOLD"
                                ? "destructive"
                                : "outline"
                            }
                          >
                            {row.approval_status || "PENDING"}
                          </Badge>
                          <Badge
                            variant={
                              row.publish_status === "PUBLISHED" ? "default" : "secondary"
                            }
                          >
                            {row.publish_status}
                          </Badge>
                          <Badge variant={row.owner_verified ? "default" : "outline"}>
                            {row.owner_verified ? "Verified" : "Unverified"}
                          </Badge>
                        </div>
                      </td>
                      <td className="py-2 text-right space-x-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setForm({
                              id: row.id,
                              product_code: row.product_code || "",
                              product_name: row.product_name || "",
                              brand_name: row.brand_name || "",
                              generic_name: row.generic_name || "",
                              category: row.category,
                              category_label: row.category_label || "",
                              composition: row.composition,
                              strength: row.strength || "",
                              form: row.form || "",
                              pack_size: row.pack_size || "",
                              manufacturer: row.manufacturer || "",
                              mfg_licence_ref: row.mfg_licence_ref || "",
                              approval_ref: row.approval_ref || "",
                              approval_status: row.approval_status || "PENDING",
                              notes: row.notes || "",
                              publish_status: row.publish_status,
                              owner_verified: row.owner_verified,
                            })
                          }
                        >
                          Edit
                        </Button>
                        {isAdmin ? (
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => handleDelete(row.id)}
                          >
                            Delete
                          </Button>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Import History Log */}
      {importLogs.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Excel Import History Log</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b text-muted-foreground uppercase">
                  <th className="pb-2 pr-3">Filename</th>
                  <th className="pb-2 pr-3">Date</th>
                  <th className="pb-2 pr-3">Total</th>
                  <th className="pb-2 pr-3">Valid</th>
                  <th className="pb-2 pr-3">Duplicates</th>
                  <th className="pb-2 pr-3">Imported</th>
                  <th className="pb-2 pr-3">Failed</th>
                  <th className="pb-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {importLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2 pr-3 font-medium">{log.filename}</td>
                    <td className="py-2 pr-3">
                      {new Date(log.uploaded_at).toLocaleString("en-IN")}
                    </td>
                    <td className="py-2 pr-3">{log.total_rows}</td>
                    <td className="py-2 pr-3">{log.valid_rows}</td>
                    <td className="py-2 pr-3">{log.duplicate_rows}</td>
                    <td className="py-2 pr-3 text-emerald-700 font-semibold">
                      {log.imported_rows}
                    </td>
                    <td className="py-2 pr-3 text-red-700">{log.failed_rows}</td>
                    <td className="py-2">
                      <Badge variant="outline">{log.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
