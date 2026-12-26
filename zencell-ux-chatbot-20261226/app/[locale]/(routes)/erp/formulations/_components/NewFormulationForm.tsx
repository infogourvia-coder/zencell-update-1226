"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { createFormulation } from "@/actions/erp/formulations";

type Line = { materialId: string; quantity: string; uomId: string };

const field = "w-full rounded-md border bg-background px-3 py-2 text-sm";

export function NewFormulationForm({
  products,
  materials,
  uoms,
}: {
  products: any[];
  materials: any[];
  uoms: any[];
}) {
  const router = useRouter();
  const kg = uoms.find((u) => u.code === "KG")?.id ?? "";
  const emptyLine = (): Line => ({ materialId: "", quantity: "", uomId: kg });

  const [productId, setProductId] = React.useState("");
  const [batchSize, setBatchSize] = React.useState("");
  const [uomId, setUomId] = React.useState("");
  const [lines, setLines] = React.useState<Line[]>([emptyLine()]);
  const [saving, setSaving] = React.useState(false);

  const setLine = (i: number, patch: Partial<Line>) =>
    setLines((prev) => prev.map((l, n) => (n === i ? { ...l, ...patch } : l)));

  const save = async () => {
    if (!productId || !uomId || !batchSize) {
      return toast.error("Select product, batch size and batch unit.");
    }
    if (lines.some((l) => !l.materialId || !l.quantity || !l.uomId)) {
      return toast.error("Fill material, quantity and unit on every line.");
    }
    setSaving(true);
    const res = await createFormulation({
      productId,
      standardBatchSize: Number(batchSize),
      uomId,
      lines: lines.map((l) => ({
        materialId: l.materialId,
        kind: materials.find((m) => m.id === l.materialId)?.kind,
        quantity: Number(l.quantity),
        uomId: l.uomId,
      })),
    });
    setSaving(false);
    if (!res.ok) return toast.error(res.error);
    toast.success("Draft formulation saved.");
    setProductId("");
    setBatchSize("");
    setLines([emptyLine()]);
    router.refresh();
  };

  const unitOptions = uoms.map((u) => (
    <option key={u.id} value={u.id}>{u.code}</option>
  ));

  return (
    <div className="space-y-3 rounded-lg border p-4">
      <h2 className="font-semibold">New formulation</h2>
      {products.length === 0 ? (
        <p className="text-sm">Add a product first, then reload this page.</p>
      ) : null}

      <div className="grid gap-3 md:grid-cols-3">
        <select aria-label="Product" className={field} value={productId} onChange={(e) => setProductId(e.target.value)}>
          <option value="">Select product</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
        <input aria-label="Batch size" className={field} type="number" min="0" placeholder="Batch size, e.g. 10000" value={batchSize} onChange={(e) => setBatchSize(e.target.value)} />
        <select aria-label="Batch unit" className={field} value={uomId} onChange={(e) => setUomId(e.target.value)}>
          <option value="">Batch unit</option>
          {unitOptions}
        </select>
      </div>

      {lines.map((line, i) => (
        <div key={i} className="grid gap-3 md:grid-cols-[2fr_1fr_1fr_auto]">
          <select aria-label="Material" className={field} value={line.materialId} onChange={(e) => setLine(i, { materialId: e.target.value })}>
            <option value="">Select material</option>
            {materials.map((m) => (
              <option key={m.id} value={m.id}>{m.name} ({m.kind})</option>
            ))}
          </select>
          <input aria-label="Quantity" className={field} type="number" min="0" step="any" placeholder="Quantity" value={line.quantity} onChange={(e) => setLine(i, { quantity: e.target.value })} />
          <select aria-label="Unit" className={field} value={line.uomId} onChange={(e) => setLine(i, { uomId: e.target.value })}>
            <option value="">Unit</option>
            {unitOptions}
          </select>
          <Button type="button" variant="outline" disabled={lines.length === 1} onClick={() => setLines((prev) => prev.filter((_, n) => n !== i))}>
            Remove
          </Button>
        </div>
      ))}

      <div className="flex gap-2">
        <Button type="button" variant="outline" onClick={() => setLines((prev) => [...prev, emptyLine()])}>
          Add material
        </Button>
        <Button type="button" disabled={saving} onClick={save}>
          {saving ? "Saving..." : "Save draft"}
        </Button>
      </div>
    </div>
  );
}
