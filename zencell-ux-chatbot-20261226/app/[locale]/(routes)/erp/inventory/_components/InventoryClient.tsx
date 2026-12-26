"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ResponsiveDataList } from "@/components/shared/ResponsiveDataList";
import { ListFilterBar } from "@/components/shared/ListFilterBar";
import { HelpDrawer } from "@/components/shared/HelpDrawer";
import {
  commitOpeningStockImport,
  previewOpeningStockImport,
} from "@/actions/erp/inventory";
import type { OpeningStockImportRow } from "@/lib/erp/stock-math";

export function InventoryClient({
  lots,
  error,
}: {
  lots: any[];
  error: string | null;
}) {
  const router = useRouter();
  const [search, setSearch] = React.useState("");
  const [kind, setKind] = React.useState("");
  const [preview, setPreview] = React.useState<{
    valid: OpeningStockImportRow[];
    errors: Array<{ rowNumber: number; message: string }>;
  } | null>(null);
  const [importing, setImporting] = React.useState(false);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return lots.filter((l) => {
      if (kind && l.materialKind !== kind) return false;
      if (!q) return true;
      return (
        l.internalLotNumber.toLowerCase().includes(q) ||
        l.materialCode.toLowerCase().includes(q) ||
        l.materialName.toLowerCase().includes(q) ||
        (l.supplierLotNumber || "").toLowerCase().includes(q)
      );
    });
  }, [lots, search, kind]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    setImporting(true);
    const res = await previewOpeningStockImport(fd);
    setImporting(false);
    if (!res.ok) return toast.error(res.error);
    setPreview({ valid: res.valid, errors: res.errors });
  };

  const handleCommitImport = async () => {
    if (!preview || preview.valid.length === 0) return;
    setImporting(true);
    const res = await commitOpeningStockImport(preview.valid);
    setImporting(false);
    if (!res.ok) return toast.error(res.error);
    toast.success(`Imported ${res.imported} lot(s) as QC Pending (${res.skipped.length} skipped).`);
    setPreview(null);
    router.refresh();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ListFilterBar
          className="flex-1"
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search internal lot, supplier lot, material..."
          filters={[
            {
              key: "kind",
              label: "Type",
              value: kind,
              onChange: setKind,
              options: [
                { label: "RM", value: "RM" },
                { label: "PM", value: "PM" },
              ],
            },
          ]}
          onReset={() => {
            setSearch("");
            setKind("");
          }}
        />
        <HelpDrawer
          guide={{
            title: "Material Lots & Stock Ledger",
            purpose: "Balances are derived strictly from the append-only stock ledger with row-locked transactions.",
            whoUsesIt: "RM/PM Stores, Production, QC, QA, Managers, and Admins.",
            requiredInfo: [
              "Opening stock import columns: material_code, internal_lot_number, quantity, uom_code (optional: supplier_lot_number, supplier_code, mfg_date, expiry_date, storage_location, coa_ref).",
              "All imported lots start as QC_PENDING until an authorized QC/QA user records approval.",
            ],
          }}
        />
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Opening Stock Import (CSV / XLSX)</CardTitle>
          <CardDescription>
            Preview before importing. Every imported lot starts as <strong>QC_PENDING</strong> (never auto-approved).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Label htmlFor="opening-stock-file" className="sr-only">Upload opening stock file</Label>
            <Input
              id="opening-stock-file"
              type="file"
              accept=".csv,.xlsx"
              disabled={importing}
              onChange={handleFileChange}
              className="max-w-sm"
            />
            {preview ? (
              <Button disabled={importing || preview.valid.length === 0} onClick={handleCommitImport}>
                {importing ? "Importing..." : `Import ${preview.valid.length} Valid Lot(s)`}
              </Button>
            ) : null}
          </div>
          {preview ? (
            <div className="rounded-md border bg-muted/20 p-3 text-xs space-y-1">
              <p>Valid rows ready: <strong>{preview.valid.length}</strong> | Errors: <strong>{preview.errors.length}</strong></p>
              {preview.errors.slice(0, 5).map((err) => (
                <p key={err.rowNumber} className="text-red-700">Row {err.rowNumber}: {err.message}</p>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <ResponsiveDataList
        rows={filtered}
        getRowKey={(l) => l.id}
        error={error}
        emptyTitle="No material lots yet"
        emptyDescription="Receive a lot or import opening stock CSV/XLSX above."
        columns={[
          {
            key: "lot",
            header: "Lot",
            render: (l) => (
              <div>
                <p className="font-mono font-semibold">{l.internalLotNumber}</p>
                {l.supplierLotNumber ? (
                  <p className="text-[11px] text-muted-foreground">Sup: {l.supplierLotNumber}</p>
                ) : null}
              </div>
            ),
          },
          {
            key: "mat",
            header: "Material",
            render: (l) => (
              <div>
                <p className="font-medium">{l.materialName}</p>
                <p className="font-mono text-[11px] text-muted-foreground">{l.materialCode} ({l.materialKind})</p>
              </div>
            ),
          },
          { key: "onHand", header: "On Hand", render: (l) => `${l.onHand} ${l.uomCode}` },
          { key: "reserved", header: "Reserved", render: (l) => `${l.reserved} ${l.uomCode}` },
          { key: "available", header: "Available", render: (l) => <span className="font-semibold">{l.available} {l.uomCode}</span> },
          { key: "expiry", header: "Expiry", render: (l) => (l.expiryDate ? new Date(l.expiryDate).toLocaleDateString("en-IN") : "—") },
          { key: "qc", header: "QC Status", render: (l) => <StatusBadge status={l.qcStatus} /> },
        ]}
        renderCard={(l) => (
          <div className="space-y-1.5 text-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono font-semibold">{l.internalLotNumber}</p>
                <p className="text-xs text-muted-foreground">{l.materialCode} — {l.materialName}</p>
              </div>
              <StatusBadge status={l.qcStatus} />
            </div>
            <div className="flex flex-wrap gap-3 text-xs">
              <span>On hand: <strong>{l.onHand} {l.uomCode}</strong></span>
              <span>Res: {l.reserved}</span>
              <span>Avail: <strong>{l.available}</strong></span>
            </div>
          </div>
        )}
      />
    </div>
  );
}
