"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ResponsiveDataList } from "@/components/shared/ResponsiveDataList";
import { HelpDrawer } from "@/components/shared/HelpDrawer";
import { upsertMaterial, upsertSupplier, upsertUom } from "@/actions/erp/masters";

export function MastersClient({
  uoms,
  suppliers,
  materials,
}: {
  uoms: any[];
  suppliers: any[];
  materials: any[];
}) {
  const router = useRouter();
  const [saving, setSaving] = React.useState(false);

  const [matCode, setMatCode] = React.useState("");
  const [matName, setMatName] = React.useState("");
  const [matKind, setMatKind] = React.useState<"RM" | "PM">("RM");
  const [matUomId, setMatUomId] = React.useState(uoms[0]?.id ?? "");
  const [matSpec, setMatSpec] = React.useState("");
  const [matStorage, setMatStorage] = React.useState("");

  const [supCode, setSupCode] = React.useState("");
  const [supName, setSupName] = React.useState("");
  const [supPhone, setSupPhone] = React.useState("");
  const [supGstin, setSupGstin] = React.useState("");

  const [uomCode, setUomCode] = React.useState("");
  const [uomName, setUomName] = React.useState("");
  const [uomDim, setUomDim] = React.useState<"MASS" | "VOLUME" | "COUNT" | "LENGTH" | "OTHER">("MASS");
  const [uomFactor, setUomFactor] = React.useState("1");

  const submitMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await upsertMaterial({
      code: matCode,
      name: matName,
      kind: matKind,
      uomId: matUomId,
      specRef: matSpec || null,
      storageCondition: matStorage || null,
      isActive: true,
    });
    setSaving(false);
    if (!res.ok) return toast.error(res.error);
    toast.success("Material saved.");
    setMatCode("");
    setMatName("");
    setMatSpec("");
    setMatStorage("");
    router.refresh();
  };

  const submitSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await upsertSupplier({
      code: supCode,
      name: supName,
      phone: supPhone || null,
      gstin: supGstin || null,
      isActive: true,
    });
    setSaving(false);
    if (!res.ok) return toast.error(res.error);
    toast.success("Supplier saved.");
    setSupCode("");
    setSupName("");
    setSupPhone("");
    setSupGstin("");
    router.refresh();
  };

  const submitUom = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await upsertUom({
      code: uomCode,
      name: uomName,
      dimension: uomDim,
      factorToBase: Number(uomFactor),
      isBase: false,
      isActive: true,
    });
    setSaving(false);
    if (!res.ok) return toast.error(res.error);
    toast.success("Unit saved.");
    setUomCode("");
    setUomName("");
    setUomFactor("1");
    router.refresh();
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <HelpDrawer
          guide={{
            title: "Manufacturing Masters",
            purpose: "Maintain RM/PM item masters, suppliers, and Units of Measure with explicit conversion factors.",
            whoUsesIt: "RM/PM Stores, Production, QA, Managers, and Admins.",
            nextStep: "Create approved formulations in Formulations / BOM and receive lots in Material Stock & Lots.",
          }}
        />
      </div>
      <Tabs defaultValue="materials">
        <TabsList className="grid w-full max-w-md grid-cols-3">
          <TabsTrigger value="materials">RM / PM</TabsTrigger>
          <TabsTrigger value="suppliers">Suppliers</TabsTrigger>
          <TabsTrigger value="uoms">Units (UoM)</TabsTrigger>
        </TabsList>

        <TabsContent value="materials" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Add RM / PM Item</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={submitMaterial} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div><Label className="text-xs">Code *</Label><Input value={matCode} onChange={(e) => setMatCode(e.target.value.toUpperCase())} placeholder="RM-001" required className="mt-1 h-10 font-mono" /></div>
                <div><Label className="text-xs">Name *</Label><Input value={matName} onChange={(e) => setMatName(e.target.value)} required className="mt-1 h-10" /></div>
                <div>
                  <Label className="text-xs">Type *</Label>
                  <select value={matKind} onChange={(e) => setMatKind(e.target.value as "RM" | "PM")} className="mt-1 h-10 w-full rounded-md border border-input bg-background px-2 text-sm">
                    <option value="RM">Raw Material (RM)</option>
                    <option value="PM">Packing Material (PM)</option>
                  </select>
                </div>
                <div>
                  <Label className="text-xs">Base Unit *</Label>
                  <select value={matUomId} onChange={(e) => setMatUomId(e.target.value)} required className="mt-1 h-10 w-full rounded-md border border-input bg-background px-2 text-sm">
                    {uoms.map((u) => <option key={u.id} value={u.id}>{u.code} ({u.name})</option>)}
                  </select>
                </div>
                <div><Label className="text-xs">Spec / Artwork Ref</Label><Input value={matSpec} onChange={(e) => setMatSpec(e.target.value)} className="mt-1 h-10" /></div>
                <div><Label className="text-xs">Storage</Label><Input value={matStorage} onChange={(e) => setMatStorage(e.target.value)} className="mt-1 h-10" /></div>
                <div className="sm:col-span-3 flex justify-end">
                  <Button type="submit" disabled={saving || !matUomId}>{saving ? "Saving..." : "Save Material"}</Button>
                </div>
              </form>
            </CardContent>
          </Card>
          <ResponsiveDataList
            rows={materials}
            getRowKey={(m) => m.id}
            emptyTitle="No RM/PM items yet"
            columns={[
              { key: "code", header: "Code", render: (m) => <span className="font-mono text-xs">{m.code}</span> },
              { key: "name", header: "Name", render: (m) => m.name },
              { key: "kind", header: "Type", render: (m) => <StatusBadge label={m.kind} tone={m.kind === "RM" ? "info" : "purple"} /> },
              { key: "uom", header: "Unit", render: (m) => m.uom?.code || "—" },
              { key: "spec", header: "Spec / Storage", render: (m) => [m.specRef, m.storageCondition].filter(Boolean).join(" • ") || "—" },
            ]}
            renderCard={(m) => (
              <div className="space-y-1 text-sm">
                <div className="flex justify-between gap-2">
                  <span className="font-semibold">{m.name}</span>
                  <StatusBadge label={m.kind} tone={m.kind === "RM" ? "info" : "purple"} />
                </div>
                <p className="font-mono text-xs text-muted-foreground">{m.code} • {m.uom?.code}</p>
              </div>
            )}
          />
        </TabsContent>

        <TabsContent value="suppliers" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Add Supplier</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={submitSupplier} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div><Label className="text-xs">Code *</Label><Input value={supCode} onChange={(e) => setSupCode(e.target.value.toUpperCase())} placeholder="SUP-001" required className="mt-1 h-10 font-mono" /></div>
                <div><Label className="text-xs">Name *</Label><Input value={supName} onChange={(e) => setSupName(e.target.value)} required className="mt-1 h-10" /></div>
                <div><Label className="text-xs">Phone</Label><Input value={supPhone} onChange={(e) => setSupPhone(e.target.value)} className="mt-1 h-10" /></div>
                <div><Label className="text-xs">GSTIN</Label><Input value={supGstin} onChange={(e) => setSupGstin(e.target.value)} className="mt-1 h-10 font-mono" /></div>
                <div className="sm:col-span-4 flex justify-end">
                  <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save Supplier"}</Button>
                </div>
              </form>
            </CardContent>
          </Card>
          <ResponsiveDataList
            rows={suppliers}
            getRowKey={(s) => s.id}
            emptyTitle="No suppliers yet"
            columns={[
              { key: "code", header: "Code", render: (s) => <span className="font-mono text-xs">{s.code}</span> },
              { key: "name", header: "Supplier", render: (s) => s.name },
              { key: "phone", header: "Phone", render: (s) => s.phone || "—" },
              { key: "gstin", header: "GSTIN", render: (s) => <span className="font-mono text-xs">{s.gstin || "—"}</span> },
              { key: "status", header: "Status", render: (s) => <StatusBadge status={s.isActive ? "ACTIVE" : "INACTIVE"} /> },
            ]}
            renderCard={(s) => (
              <div className="flex justify-between gap-2 text-sm">
                <div><p className="font-semibold">{s.name}</p><p className="font-mono text-xs text-muted-foreground">{s.code} • {s.phone || "—"}</p></div>
                <StatusBadge status={s.isActive ? "ACTIVE" : "INACTIVE"} />
              </div>
            )}
          />
        </TabsContent>

        <TabsContent value="uoms" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Add Unit of Measure</CardTitle></CardHeader>
            <CardContent>
              <form onSubmit={submitUom} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <div><Label className="text-xs">Code *</Label><Input value={uomCode} onChange={(e) => setUomCode(e.target.value.toUpperCase())} placeholder="BOX" required className="mt-1 h-10 font-mono" /></div>
                <div><Label className="text-xs">Name *</Label><Input value={uomName} onChange={(e) => setUomName(e.target.value)} required className="mt-1 h-10" /></div>
                <div>
                  <Label className="text-xs">Dimension *</Label>
                  <select value={uomDim} onChange={(e) => setUomDim(e.target.value as any)} className="mt-1 h-10 w-full rounded-md border border-input bg-background px-2 text-sm">
                    <option value="MASS">MASS (kg base)</option>
                    <option value="VOLUME">VOLUME (L base)</option>
                    <option value="COUNT">COUNT (nos base)</option>
                    <option value="LENGTH">LENGTH</option>
                    <option value="OTHER">OTHER</option>
                  </select>
                </div>
                <div><Label className="text-xs">Factor to Base *</Label><Input type="number" step="0.000001" min="0.000001" value={uomFactor} onChange={(e) => setUomFactor(e.target.value)} required className="mt-1 h-10" /></div>
                <div className="sm:col-span-4 flex justify-end">
                  <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save Unit"}</Button>
                </div>
              </form>
            </CardContent>
          </Card>
          <ResponsiveDataList
            rows={uoms}
            getRowKey={(u) => u.id}
            emptyTitle="No units configured"
            columns={[
              { key: "code", header: "Code", render: (u) => <span className="font-mono font-semibold">{u.code}</span> },
              { key: "name", header: "Name", render: (u) => u.name },
              { key: "dim", header: "Dimension", render: (u) => <StatusBadge label={u.dimension} tone="info" /> },
              { key: "factor", header: "Factor to Base", render: (u) => <span className="font-mono text-xs">{u.factorToBase}</span> },
            ]}
            renderCard={(u) => (
              <div className="flex justify-between gap-2 text-sm">
                <div><p className="font-semibold">{u.code} — {u.name}</p><p className="font-mono text-xs text-muted-foreground">Factor: {u.factorToBase}</p></div>
                <StatusBadge label={u.dimension} tone="info" />
              </div>
            )}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
