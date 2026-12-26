"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { upsertPost, publishPost } from "@/actions/cms/posts";

type Msg = { type: "success" | "error"; text: string } | null;
const empty = { slug:"", title_en:"", title_hi:"", seo_title_en:"", seo_title_hi:"", excerpt_en:"", excerpt_hi:"", seo_desc_en:"", seo_desc_hi:"", body_en:"", body_hi:"", cover_image_key:"" };

export function BlogAdmin({ initial }: { initial: any[] }) {
  const [form, setForm] = useState<any>(empty);
  const [msg, setMsg] = useState<Msg>(null);
  const [saving, setSaving] = useState(false);
  const [publishingId, setPublishingId] = useState<string | null>(null);

  const save = async (publish=false) => {
    setMsg(null);
    setSaving(true);
    try {
      const res = await upsertPost({ ...form, status: publish ? "PUBLISHED":"DRAFT" });
      if ((res as any)?.error) { const t = (res as any).error; toast.error(t); setMsg({ type: "error", text: t }); return; }
      toast.success(publish ? "Saved and published" : "Draft saved");
      setMsg({ type: "success", text: publish ? "Post saved and published." : "Draft saved." });
      setTimeout(() => location.reload(), 400);
    } catch (e: any) {
      const t = e?.message || "Save failed";
      toast.error(t);
      setMsg({ type: "error", text: t });
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (p:any) => {
    const nextPublish = p.status !== "PUBLISHED";
    const ok = window.confirm(nextPublish ? `Publish "${p.title_en || p.slug}"? It will be visible on the public site.` : `Unpublish "${p.title_en || p.slug}"? It will be hidden from the public site.`);
    if (!ok) return;
    setMsg(null);
    setPublishingId(p.id);
    try {
      const res = await publishPost(p.id, nextPublish);
      if ((res as any)?.error) { const t = (res as any).error; toast.error(t); setMsg({ type: "error", text: t }); return; }
      toast.success(nextPublish ? "Published" : "Unpublished");
      setTimeout(() => location.reload(), 300);
    } catch (e: any) {
      const t = e?.message || "Update failed";
      toast.error(t);
      setMsg({ type: "error", text: t });
    } finally {
      setPublishingId(null);
    }
  };

  const edit = (p:any) => { setMsg(null); setForm({ id:p.id, slug:p.slug??"", title_en:p.title_en??"", title_hi:p.title_hi??"", seo_title_en:p.seo_title_en??"", seo_title_hi:p.seo_title_hi??"", excerpt_en:p.excerpt_en??"", excerpt_hi:p.excerpt_hi??"", seo_desc_en:p.seo_desc_en??"", seo_desc_hi:p.seo_desc_hi??"", body_en:p.body_en??"", body_hi:p.body_hi??"", cover_image_key:p.cover_image_key??"" }); };
  const slug = (form.slug || "").trim();

  return (<div className="grid gap-4 xl:grid-cols-2"><Card><CardHeader><CardTitle>{form.id?"Edit post":"New post"}</CardTitle></CardHeader><CardContent className="space-y-3">
    {msg && (
      <div className={`rounded-md border px-3 py-2 text-sm ${msg.type === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-green-200 bg-green-50 text-green-800"}`}>
        {msg.text}
      </div>
    )}
    <div className="space-y-1">
      <label className="text-sm font-medium">Slug *</label>
      <Input placeholder="e.g. pcd-franchise-guide" value={form.slug} onChange={e=>setForm({...form,slug:e.target.value})} />
      <p className="text-xs text-muted-foreground">Lowercase URL slug (letters, numbers, hyphens). Used in the public blog URL.</p>
    </div>
    {slug ? (
      <div className="rounded-md border bg-muted/30 px-3 py-2 text-xs text-muted-foreground space-y-1">
        <div>Public preview links (work when published):</div>
        <div>EN: <a className="underline" href={`/en/blog/${slug}`} target="_blank" rel="noreferrer">/en/blog/{slug}</a></div>
        <div>HI: <a className="underline" href={`/hi/blog/${slug}`} target="_blank" rel="noreferrer">/hi/blog/{slug}</a></div>
      </div>
    ) : null}
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="block text-sm space-y-1"><span className="font-medium">Title (EN) *</span><Input placeholder="English title" value={form.title_en} onChange={e=>setForm({...form,title_en:e.target.value})} /></label>
      <label className="block text-sm space-y-1"><span className="font-medium">Title (HI)</span><Input placeholder="Hindi title (optional)" value={form.title_hi} onChange={e=>setForm({...form,title_hi:e.target.value})} /></label>
    </div>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="block text-sm space-y-1"><span className="font-medium">SEO title (EN)</span><Input placeholder="Optional SEO title" value={form.seo_title_en} onChange={e=>setForm({...form,seo_title_en:e.target.value})} /></label>
      <label className="block text-sm space-y-1"><span className="font-medium">SEO title (HI)</span><Input placeholder="Optional SEO title (Hindi)" value={form.seo_title_hi} onChange={e=>setForm({...form,seo_title_hi:e.target.value})} /></label>
    </div>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="block text-sm space-y-1"><span className="font-medium">Excerpt (EN)</span><Input placeholder="Short summary" value={form.excerpt_en} onChange={e=>setForm({...form,excerpt_en:e.target.value})} /></label>
      <label className="block text-sm space-y-1"><span className="font-medium">Excerpt (HI)</span><Input placeholder="Short summary (Hindi)" value={form.excerpt_hi} onChange={e=>setForm({...form,excerpt_hi:e.target.value})} /></label>
    </div>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="block text-sm space-y-1"><span className="font-medium">SEO description (EN)</span><Input placeholder="Optional meta description" value={form.seo_desc_en} onChange={e=>setForm({...form,seo_desc_en:e.target.value})} /></label>
      <label className="block text-sm space-y-1"><span className="font-medium">SEO description (HI)</span><Input placeholder="Optional meta description (Hindi)" value={form.seo_desc_hi} onChange={e=>setForm({...form,seo_desc_hi:e.target.value})} /></label>
    </div>
    <div className="space-y-1">
      <label className="text-sm font-medium">Cover image key</label>
      <Input placeholder="R2/MinIO key (optional)" value={form.cover_image_key} onChange={e=>setForm({...form,cover_image_key:e.target.value})} />
      <p className="text-xs text-muted-foreground">Use a media key from the Media library (not a full URL).</p>
    </div>
    <label className="block text-sm space-y-1"><span className="font-medium">Body (EN)</span><Textarea className="min-h-[160px]" placeholder="Post content (English)" value={form.body_en} onChange={e=>setForm({...form,body_en:e.target.value})} /></label>
    <label className="block text-sm space-y-1"><span className="font-medium">Body (HI)</span><Textarea className="min-h-[160px]" placeholder="Post content (Hindi)" value={form.body_hi} onChange={e=>setForm({...form,body_hi:e.target.value})} /></label>
    <p className="text-xs text-muted-foreground">Draft = not public. &quot;Save + Publish (admin)&quot; makes it live immediately (admin only).</p>
    <div className="flex gap-2"><Button onClick={()=>save(false)} disabled={saving}>{saving ? "Saving..." : "Save draft"}</Button><Button variant="outline" onClick={()=>save(true)} disabled={saving}>{saving ? "Saving..." : "Save + Publish (admin)"}</Button>{form.id && <Button variant="ghost" onClick={()=>{ setForm(empty); setMsg(null); }}>New</Button>}</div>
  </CardContent></Card><Card><CardHeader><CardTitle>Posts</CardTitle></CardHeader><CardContent className="space-y-2">{initial.length===0?<p className="text-sm text-muted-foreground">No posts.</p>:initial.map((p:any)=>(<div key={p.id} className="flex items-center justify-between rounded border p-3 gap-3"><div><div className="font-medium">{p.title_en||p.slug}</div><div className="text-xs text-muted-foreground">/{p.slug} · {p.status}{p.title_hi ? " · HI" : ""}</div></div><div className="flex gap-2"><Button size="sm" variant="outline" onClick={()=>edit(p)}>Edit</Button><Button size="sm" variant="ghost" onClick={()=>toggle(p)} disabled={publishingId===p.id}>{publishingId===p.id ? "..." : (p.status==="PUBLISHED"?"Unpublish":"Publish")}</Button></div></div>))}</CardContent></Card></div>);
}
