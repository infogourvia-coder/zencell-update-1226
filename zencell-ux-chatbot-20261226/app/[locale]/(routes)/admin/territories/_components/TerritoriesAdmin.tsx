"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { upsertTerritory, deleteTerritory } from "@/actions/crm/territories/territories";

type Row = { id: string; state: string; district: string | null; status: string; partner_name: string | null; notes: string | null };

export function TerritoriesAdmin({ initial }: { initial: Row[] }) {
  const [rows, setRows] = useState(initial);
  const [state, setState] = useState("");
  const [district, setDistrict] = useState("");
  const [status, setStatus] = useState("AVAILABLE");
  const [saving, setSaving] = useState(false);

  const add = async () => {
    if (!state.trim()) { toast.error("State is required"); return; }
    setSaving(true);
    const res = await upsertTerritory({ state, district: district || null, status });
    setSaving(false);
    if ((res as any)?.error) { toast.error((res as any).error); return; }
    const row = (res as any).data as Row;
    setRows((prev) => {
      const idx = prev.findIndex((p) => p.id === row.id);
      if (idx >= 0) { const copy=[...prev]; copy[idx]=row; return copy; }
      return [...prev, row].sort((a,b)=> (a.state+a.district).localeCompare(b.state+b.district));
    });
    setState(""); setDistrict(""); setStatus("AVAILABLE");
    toast.success("Territory saved");
  };

  const changeStatus = async (row: Row, next: string) => {
    const res = await upsertTerritory({ id: row.id, state: row.state, district: row.district, status: next, partner_name: row.partner_name, notes: row.notes });
    if ((res as any)?.error) { toast.error((res as any).error); return; }
    setRows((prev) => prev.map((p) => p.id === row.id ? { ...p, status: next } : p));
  };

  const remove = async (id: string) => {
    const res = await deleteTerritory(id);
    if ((res as any)?.error) { toast.error((res as any).error); return; }
    setRows((prev) => prev.filter((p) => p.id !== id));
  };

  return (
    <Card>
      <CardHeader><CardTitle>Territories</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-2 md:grid-cols-4">
          <Input placeholder="State" value={state} onChange={(e) => setState(e.target.value)} />
          <Input placeholder="District (optional)" value={district} onChange={(e) => setDistrict(e.target.value)} />
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="AVAILABLE">Available</SelectItem>
              <SelectItem value="RESERVED">Reserved</SelectItem>
              <SelectItem value="ALLOTTED">Allotted</SelectItem>
            </SelectContent>
          </Select>
          <Button disabled={saving} onClick={add}>Add / Update</Button>
        </div>
        <div className="rounded-md border overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b bg-muted/30"><th className="p-2 text-left">State</th><th className="p-2 text-left">District</th><th className="p-2 text-left">Status</th><th className="p-2 text-right">Action</th></tr></thead>
            <tbody>
              {rows.length === 0 ? <tr><td className="p-3 text-muted-foreground" colSpan={4}>No territories yet.</td></tr> : rows.map((r) => (
                <tr key={r.id} className="border-b">
                  <td className="p-2">{r.state}</td>
                  <td className="p-2">{r.district || "—"}</td>
                  <td className="p-2">
                    <Select value={r.status} onValueChange={(v) => changeStatus(r, v)}>
                      <SelectTrigger className="h-8 w-[150px]"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="AVAILABLE">Available</SelectItem>
                        <SelectItem value="RESERVED">Reserved</SelectItem>
                        <SelectItem value="ALLOTTED">Allotted</SelectItem>
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="p-2 text-right"><Button variant="ghost" size="sm" onClick={() => remove(r.id)}>Delete</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
