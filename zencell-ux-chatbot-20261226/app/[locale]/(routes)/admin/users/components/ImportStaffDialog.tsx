"use client";

import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { importStaffFromSpreadsheet, type StaffImportResult } from "@/actions/admin/users/import-staff";

export function ImportStaffDialog() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<StaffImportResult | null>(null);

  const onImport = async () => {
    if (!file) {
      toast.error("Please select an .xlsx or .csv file");
      return;
    }
    setBusy(true);
    setResult(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await importStaffFromSpreadsheet(fd);
      setResult(res);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(`Imported: ${res.created} created, ${res.updated} updated, ${res.skipped} skipped.`);
      router.refresh();
    } catch {
      toast.error("Staff import failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !busy && setOpen(v)}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          <Upload className="mr-2 h-4 w-4" />
          Import staff (Excel/CSV)
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Import staff directory</DialogTitle>
          <DialogDescription>
            Upload an .xlsx or .csv file (max 500 rows, 5MB). Numbers are normalized to +91 and de-duplicated.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/30 p-3">
            <span className="text-xs text-muted-foreground">
              Need the right columns? Download the Excel template.
            </span>
            <Button type="button" variant="secondary" size="sm" asChild>
              <a href="/api/admin/users/template" download>
                <Download className="mr-2 h-3.5 w-3.5" />
                Download template
              </a>
            </Button>
          </div>

          <div className="space-y-2">
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx,.csv"
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setResult(null);
              }}
              className="block w-full text-sm file:mr-3 file:rounded-md file:border file:border-input file:bg-background file:px-3 file:py-1.5 file:text-sm file:font-medium"
              disabled={busy}
            />
            <p className="text-xs text-muted-foreground">
              New staff are created without a password (shown as &quot;Password not set&quot;) until an admin sets one.
            </p>
          </div>

          {result ? (
            <div className="space-y-2 rounded-md border p-3 text-sm">
              {result.error ? (
                <p className="text-destructive">{result.error}</p>
              ) : (
                <p className="font-medium">
                  Created: {result.created} · Updated: {result.updated} · Skipped: {result.skipped}
                </p>
              )}
              {result.errors.length > 0 ? (
                <ul className="max-h-40 list-disc space-y-1 overflow-y-auto pl-5 text-xs text-destructive">
                  {result.errors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>
            Close
          </Button>
          <Button type="button" onClick={onImport} disabled={busy || !file}>
            {busy ? "Importing..." : "Import"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
