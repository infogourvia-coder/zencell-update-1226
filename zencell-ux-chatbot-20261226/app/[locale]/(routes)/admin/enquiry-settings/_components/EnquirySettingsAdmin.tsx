"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ENQUIRY_TYPE_LABELS, ENQUIRY_TYPES } from "@/lib/enquiries";
import { upsertEnquiryStage, deleteEnquiryStage, resetDefaultStages } from "@/actions/crm/enquiry-config/stages";
import { upsertAssignmentRule, deleteAssignmentRule } from "@/actions/crm/enquiry-config/assignment-rules";

type Stage = { id: string; type: string; name: string; order: number; is_default: boolean; is_active: boolean };
type Rule = { id: string; type: string | null; state: string | null; assignee_id: string; is_active: boolean; priority: number };
type User = { id: string; name: string | null; email: string | null };

export function EnquirySettingsAdmin({ initialStages, initialRules, users }: { initialStages: Stage[]; initialRules: Rule[]; users: User[] }) {
  const [stages, setStages] = useState(initialStages);
  const [rules, setRules] = useState(initialRules);
  const [newStage, setNewStage] = useState({ type: "PCD_FRANCHISE", name: "", order: 0 });
  const [newRule, setNewRule] = useState({ type: "PCD_FRANCHISE" as string, state: "", assignee_id: "", priority: 0 });

  const addStage = async () => {
    if (!newStage.name.trim()) return;
    const res = await upsertEnquiryStage({ type: newStage.type as any, name: newStage.name, order: Number(newStage.order) || 0, is_active: true, is_default: false });
    if ((res as any)?.error) { toast.error((res as any).error); return; }
    setStages((p) => [...p, (res as any).data].sort((a,b)=> (a.type+a.order).localeCompare(b.type+String(b.order))));
    setNewStage((s) => ({ ...s, name: "" }));
    toast.success("Stage added");
  };
  const removeStage = async (id: string) => {
    const res = await deleteEnquiryStage(id); if ((res as any)?.error) { toast.error((res as any).error); return; }
    setStages((p) => p.filter((s) => s.id !== id));
  };
  const doReset = async (type: string) => {
    const res = await resetDefaultStages(type as any); if ((res as any)?.error) { toast.error((res as any).error); return; }
    toast.success("Defaults restored; reload page to see."); location.reload();
  };

  const addRule = async () => {
    if (!newRule.assignee_id) { toast.error("Pick assignee"); return; }
    const res = await upsertAssignmentRule({ type: (newRule.type === "ANY" ? null : newRule.type) as any, state: newRule.state || null, assignee_id: newRule.assignee_id, priority: Number(newRule.priority) || 0, is_active: true });
    if ((res as any)?.error) { toast.error((res as any).error); return; }
    setRules((p) => [...p, (res as any).data]);
    setNewRule({ type: "PCD_FRANCHISE", state: "", assignee_id: "", priority: 0 });
    toast.success("Rule saved");
  };
  const removeRule = async (id: string) => {
    const res = await deleteAssignmentRule(id); if ((res as any)?.error) { toast.error((res as any).error); return; }
    setRules((p) => p.filter((r) => r.id !== id));
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><CardTitle>Enquiry stages</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2 flex-wrap">
            {ENQUIRY_TYPES.map((t) => <Button key={t} variant="outline" size="sm" onClick={() => doReset(t)}>Reset {ENQUIRY_TYPE_LABELS[t]} defaults</Button>)}
          </div>
          <div className="grid gap-2 md:grid-cols-4">
            <Select value={newStage.type} onValueChange={(v) => setNewStage((s) => ({ ...s, type: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{ENQUIRY_TYPES.map((t) => <SelectItem key={t} value={t}>{ENQUIRY_TYPE_LABELS[t]}</SelectItem>)}</SelectContent>
            </Select>
            <Input placeholder="Stage name" value={newStage.name} onChange={(e) => setNewStage((s) => ({ ...s, name: e.target.value }))} />
            <Input placeholder="Order" type="number" value={newStage.order} onChange={(e) => setNewStage((s) => ({ ...s, order: Number(e.target.value) }))} />
            <Button onClick={addStage}>Add stage</Button>
          </div>
          <div className="rounded-md border overflow-x-auto">
            <table className="w-full text-sm"><thead><tr className="border-b bg-muted/30"><th className="p-2 text-left">Type</th><th className="p-2 text-left">Stage</th><th className="p-2 text-left">Order</th><th className="p-2 text-right">Action</th></tr></thead>
              <tbody>{stages.map((s) => (<tr key={s.id} className="border-b"><td className="p-2">{ENQUIRY_TYPE_LABELS[s.type as keyof typeof ENQUIRY_TYPE_LABELS] ?? s.type}</td><td className="p-2">{s.name}{s.is_default?" (default)":""}</td><td className="p-2">{s.order}</td><td className="p-2 text-right"><Button variant="ghost" size="sm" onClick={() => removeStage(s.id)}>Delete</Button></td></tr>))}</tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Assignment rules</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2 md:grid-cols-5">
            <Select value={newRule.type} onValueChange={(v) => setNewRule((s) => ({ ...s, type: v }))}>
              <SelectTrigger><SelectValue placeholder="Type (optional)" /></SelectTrigger>
              <SelectContent><SelectItem value="ANY">Any type</SelectItem>{ENQUIRY_TYPES.map((t) => <SelectItem key={t} value={t}>{ENQUIRY_TYPE_LABELS[t]}</SelectItem>)}</SelectContent>
            </Select>
            <Input placeholder="State (optional)" value={newRule.state} onChange={(e) => setNewRule((s) => ({ ...s, state: e.target.value }))} />
            <Select value={newRule.assignee_id} onValueChange={(v) => setNewRule((s) => ({ ...s, assignee_id: v }))}>
              <SelectTrigger><SelectValue placeholder="Assignee" /></SelectTrigger>
              <SelectContent>{users.map((u) => <SelectItem key={u.id} value={u.id}>{u.name || u.email || u.id}</SelectItem>)}</SelectContent>
            </Select>
            <Input placeholder="Priority" type="number" value={newRule.priority} onChange={(e) => setNewRule((s) => ({ ...s, priority: Number(e.target.value) }))} />
            <Button onClick={addRule}>Add rule</Button>
          </div>
          <div className="rounded-md border overflow-x-auto">
            <table className="w-full text-sm"><thead><tr className="border-b bg-muted/30"><th className="p-2 text-left">Type</th><th className="p-2 text-left">State</th><th className="p-2 text-left">Assignee</th><th className="p-2 text-left">Priority</th><th className="p-2 text-right">Action</th></tr></thead>
              <tbody>{rules.map((r) => { const u = users.find((x)=>x.id===r.assignee_id); return (<tr key={r.id} className="border-b"><td className="p-2">{r.type ? (ENQUIRY_TYPE_LABELS[r.type as keyof typeof ENQUIRY_TYPE_LABELS] ?? r.type) : "Any"}</td><td className="p-2">{r.state || "Any"}</td><td className="p-2">{u?.name || u?.email || r.assignee_id}</td><td className="p-2">{r.priority}</td><td className="p-2 text-right"><Button variant="ghost" size="sm" onClick={() => removeRule(r.id)}>Delete</Button></td></tr>); })}</tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground">Matching order: type+state, then type, then state, then global. Fallback is least-loaded active admin/manager/sales user.</p>
        </CardContent>
      </Card>
    </div>
  );
}
