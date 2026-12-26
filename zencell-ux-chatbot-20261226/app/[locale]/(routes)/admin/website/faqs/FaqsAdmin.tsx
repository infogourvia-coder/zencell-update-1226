"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { upsertFaq, deleteFaq } from "@/actions/cms/faqs";

type Msg = { type: "success" | "error"; text: string } | null;
const empty = { page_slug:"pcd-pharma-franchise", question_en:"", question_hi:"", answer_en:"", answer_hi:"", order:0, is_published:true };

export function FaqsAdmin({ initial }: { initial: any[] }) {
  const [form, setForm] = useState<any>(empty);
  const [msg, setMsg] = useState<Msg>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setMsg(null);
    setSaving(true);
    try {
      const res = await upsertFaq({ ...form, order: Number(form.order)||0 });
      if ((res as any)?.error) { const t = (res as any).error; toast.error(t); setMsg({ type: "error", text: t }); return; }
      toast.success("Saved");
      setMsg({ type: "success", text: "FAQ saved." });
      setTimeout(() => location.reload(), 350);
    } catch (e: any) {
      const t = e?.message || "Save failed";
      toast.error(t); setMsg({ type: "error", text: t });
    } finally { setSaving(false); }
  };

  const edit = (f:any) => { setMsg(null); setForm({ id:f.id, page_slug:f.page_slug ?? "", question_en:f.question_en ?? "", question_hi:f.question_hi ?? "", answer_en:f.answer_en ?? "", answer_hi:f.answer_hi ?? "", order:f.order ?? 0, is_published:f.is_published ?? true }); };
  const del = async (id:string) => {
    if (!confirm("Delete this FAQ?")) return;
    setMsg(null);
    try {
      const res = await deleteFaq(id);
      if ((res as any)?.error) { const t = (res as any).error; toast.error(t); setMsg({ type: "error", text: t }); return; }
      toast.success("Deleted");
      setTimeout(() => location.reload(), 300);
    } catch (e: any) {
      const t = e?.message || "Delete failed";
      toast.error(t); setMsg({ type: "error", text: t });
    }
  };

  return (<div className="grid gap-4 xl:grid-cols-2"><Card><CardHeader><CardTitle>{form.id ? "Edit FAQ" : "New FAQ"}</CardTitle></CardHeader><CardContent className="space-y-3">
    {msg && (
      <div className={`rounded-md border px-3 py-2 text-sm ${msg.type === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-green-200 bg-green-50 text-green-800"}`}>
        {msg.text}
      </div>
    )}
    <div className="space-y-1">
      <label className="text-sm font-medium">Page slug</label>
      <Input placeholder="e.g. pcd-pharma-franchise" value={form.page_slug} onChange={e=>setForm({...form,page_slug:e.target.value})} />
      <p className="text-xs text-muted-foreground">Which public page shows this FAQ. Examples: <code>home</code>, <code>pcd-pharma-franchise</code>, <code>third-party-manufacturing</code>, <code>about</code>. Leave empty for a global FAQ (if supported).</p>
    </div>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="block text-sm space-y-1"><span className="font-medium">Question (EN) *</span><Input placeholder="Question in English" value={form.question_en} onChange={e=>setForm({...form,question_en:e.target.value})} /></label>
      <label className="block text-sm space-y-1"><span className="font-medium">Question (HI)</span><Input placeholder="Question in Hindi (optional)" value={form.question_hi} onChange={e=>setForm({...form,question_hi:e.target.value})} /></label>
    </div>
    <label className="block text-sm space-y-1"><span className="font-medium">Answer (EN) *</span><Textarea placeholder="Answer in English" value={form.answer_en} onChange={e=>setForm({...form,answer_en:e.target.value})} /></label>
    <label className="block text-sm space-y-1"><span className="font-medium">Answer (HI)</span><Textarea placeholder="Answer in Hindi (optional)" value={form.answer_hi} onChange={e=>setForm({...form,answer_hi:e.target.value})} /></label>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="block text-sm space-y-1"><span className="font-medium">Display order</span><Input placeholder="0" type="number" value={form.order} onChange={e=>setForm({...form,order:e.target.value})} /><p className="text-xs text-muted-foreground">Lower numbers appear first.</p></label>
      <label className="flex items-center gap-2 text-sm pt-6"><input type="checkbox" checked={!!form.is_published} onChange={e=>setForm({...form,is_published:e.target.checked})} /> Published (visible on site)</label>
    </div>
    <div className="flex gap-2"><Button onClick={save} disabled={saving}>{saving ? "Saving..." : (form.id ? "Save FAQ" : "Add FAQ")}</Button>{form.id && <Button variant="ghost" onClick={()=>{ setForm(empty); setMsg(null); }}>New</Button>}</div>
  </CardContent></Card><Card><CardHeader><CardTitle>FAQs</CardTitle></CardHeader><CardContent className="space-y-2">{initial.map((f:any)=>(<div key={f.id} className="rounded border p-3"><div className="text-xs text-muted-foreground">{f.page_slug || "global"} · order {f.order} · {f.is_published ? "published" : "hidden"}</div><div className="font-medium">{f.question_en}</div>{f.question_hi ? <div className="text-sm text-slate-500">{f.question_hi}</div> : null}<div className="text-sm text-muted-foreground mt-1 whitespace-pre-line">{f.answer_en}</div><div className="mt-2 flex gap-2"><Button size="sm" variant="outline" onClick={()=>edit(f)}>Edit</Button><Button size="sm" variant="ghost" onClick={()=>del(f.id)}>Delete</Button></div></div>))}</CardContent></Card></div>);
}
