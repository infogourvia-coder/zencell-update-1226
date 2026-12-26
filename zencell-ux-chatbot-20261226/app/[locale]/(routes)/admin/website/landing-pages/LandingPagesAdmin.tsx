"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { upsertLandingPage, publishLandingPage, listLandingPageVersions, rollbackLandingPageVersion } from "@/actions/cms/landing-pages";

const empty = { slug: "", title_en: "", title_hi: "", seo_title_en: "", seo_title_hi: "", seo_desc_en: "", seo_desc_hi: "", template: "lead", contentJson: '{"sections":[{"type":"hero","order":0,"enabled":true,"content":{"title":"Heading","title_hi":"Heading (Hindi)","subtitle":"Subheading","subtitle_hi":"Subheading (Hindi)"}}]}' };
type Ver = { id: string; createdAt: string | Date; note: string | null; createdBy: string | null };

export function LandingPagesAdmin({ initial }: { initial: any[] }) {
  const [form, setForm] = useState<any>(empty);
  const [versions, setVersions] = useState<Ver[]>([]);
  const [loadingVersions, setLoadingVersions] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [confirmAction, setConfirmAction] = useState<null | { kind: "publish"; page: any } | { kind: "rollback"; versionId: string }>(null);

  const loadVersions = async (id: string) => {
    setLoadingVersions(true);
    const res = await listLandingPageVersions(id);
    setLoadingVersions(false);
    if ((res as any)?.error) { toast.error((res as any).error); return; }
    setVersions((res as any).data || []);
  };

  const save = async (publish = false) => {
    let content = {};
    try { content = JSON.parse(form.contentJson || "{}"); }
    catch (e: any) { setMessage({ type: "error", text: `Content JSON is invalid: ${e?.message || "parse error"}` }); toast.error("Content JSON is invalid"); return; }
    setMessage(null);
    const res = await upsertLandingPage({ id: form.id, slug: form.slug, title_en: form.title_en, title_hi: form.title_hi, seo_title_en: form.seo_title_en, seo_title_hi: form.seo_title_hi, seo_desc_en: form.seo_desc_en, seo_desc_hi: form.seo_desc_hi, template: form.template, content, status: publish ? "PUBLISHED" : "DRAFT" });
    if ((res as any)?.error) { setMessage({ type: "error", text: (res as any).error }); toast.error((res as any).error); return; }
    toast.success(publish ? "Saved. Publish requested (admin required)." : "Draft saved.");
    location.reload();
  };

  const edit = async (p: any) => {
    setMessage(null);
    setForm({ id: p.id, slug: p.slug, title_en: p.title_en ?? "", title_hi: p.title_hi ?? "", seo_title_en: p.seo_title_en ?? "", seo_title_hi: p.seo_title_hi ?? "", seo_desc_en: p.seo_desc_en ?? "", seo_desc_hi: p.seo_desc_hi ?? "", template: p.template ?? "lead", contentJson: JSON.stringify(p.content ?? {}, null, 2) });
    await loadVersions(p.id);
  };

  const toggle = async (p: any) => {
    setConfirmAction(null);
    const res = await publishLandingPage(p.id, p.status !== "PUBLISHED");
    if ((res as any)?.error) { setMessage({ type: "error", text: (res as any).error }); toast.error((res as any).error); return; }
    toast.success(p.status === "PUBLISHED" ? "Landing page unpublished." : "Landing page published.");
    location.reload();
  };

  const doRollback = async (versionId: string) => {
    if (!form.id) return;
    setConfirmAction(null);
    const res = await rollbackLandingPageVersion(form.id, versionId);
    if ((res as any)?.error) { setMessage({ type: "error", text: (res as any).error }); toast.error((res as any).error); return; }
    toast.success("Rolled back to draft");
    location.reload();
  };

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>{form.id ? "Edit landing page" : "Create landing page"}</CardTitle>
          <CardDescription>Campaign page URL format: <code>/en/lp/your-slug</code> (or <code>/hi/lp/your-slug</code>).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {message ? (
            <div className={`rounded-md border px-3 py-2 text-sm ${message.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-red-200 bg-red-50 text-red-900"}`}>
              {message.text}
            </div>
          ) : null}

          <div className="rounded-md border bg-muted/20 p-3 text-xs text-muted-foreground space-y-1">
            <p className="font-medium text-foreground">Content JSON guide</p>
            <p>Use <code>{'{"sections":[...]}'}</code> or a section array. Each section usually has <code>type</code>, <code>order</code>, <code>enabled</code>, <code>content</code>.</p>
            <p>Bilingual: use <code>*_hi</code> fields or nested <code>{"{en:{...},hi:{...}}"}</code>.</p>
          </div>

          <label className="block text-sm space-y-1">
            <span className="text-muted-foreground">Slug (URL)</span>
            <Input placeholder="pcd-pharma-franchise" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} />
            <span className="text-xs text-muted-foreground">Public URL: <code>/en/lp/{form.slug || "your-slug"}</code></span>
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-sm"><span className="text-muted-foreground">Title (English)</span><Input placeholder="Title (EN)" value={form.title_en} onChange={(e) => setForm({ ...form, title_en: e.target.value })} /></label>
            <label className="space-y-1 text-sm"><span className="text-muted-foreground">Title (Hindi)</span><Input placeholder="Title (HI)" value={form.title_hi} onChange={(e) => setForm({ ...form, title_hi: e.target.value })} /></label>
            <label className="space-y-1 text-sm"><span className="text-muted-foreground">SEO title (English)</span><Input placeholder="SEO title (EN)" value={form.seo_title_en} onChange={(e) => setForm({ ...form, seo_title_en: e.target.value })} /></label>
            <label className="space-y-1 text-sm"><span className="text-muted-foreground">SEO title (Hindi)</span><Input placeholder="SEO title (HI)" value={form.seo_title_hi} onChange={(e) => setForm({ ...form, seo_title_hi: e.target.value })} /></label>
            <label className="space-y-1 text-sm"><span className="text-muted-foreground">SEO description (English)</span><Input placeholder="SEO description (EN)" value={form.seo_desc_en} onChange={(e) => setForm({ ...form, seo_desc_en: e.target.value })} /></label>
            <label className="space-y-1 text-sm"><span className="text-muted-foreground">SEO description (Hindi)</span><Input placeholder="SEO description (HI)" value={form.seo_desc_hi} onChange={(e) => setForm({ ...form, seo_desc_hi: e.target.value })} /></label>
          </div>

          <label className="space-y-1 text-sm block">
            <span className="text-muted-foreground">Template name (internal label)</span>
            <Input placeholder="lead" value={form.template} onChange={(e) => setForm({ ...form, template: e.target.value })} />
          </label>

          <label className="block text-sm space-y-1">
            <span className="text-muted-foreground">Content JSON</span>
            <Textarea className="font-mono text-xs min-h-[180px]" value={form.contentJson} onChange={(e) => setForm({ ...form, contentJson: e.target.value })} />
          </label>

          <div className="flex flex-wrap gap-2">
            <Button onClick={() => save(false)}>Save draft</Button>
            <Button variant="outline" onClick={() => save(true)}>Save + Publish (admin only)</Button>
            {form.id && <Button variant="ghost" onClick={() => { setForm(empty); setVersions([]); setMessage(null); setConfirmAction(null); }}>New</Button>}
            {form.slug ? <Button variant="ghost" asChild><a href={`/en/lp/${encodeURIComponent(form.slug)}?preview=1`} target="_blank" rel="noreferrer">Preview (English)</a></Button> : null}
            {form.slug ? <Button variant="ghost" asChild><a href={`/hi/lp/${encodeURIComponent(form.slug)}?preview=1`} target="_blank" rel="noreferrer">Preview (Hindi)</a></Button> : null}
          </div>

          {form.id && (
            <div className="rounded border p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-medium">Version history</div>
                  <p className="text-xs text-muted-foreground">Rollback restores a previous version as a draft (admin only).</p>
                </div>
                <Button size="sm" variant="ghost" onClick={() => loadVersions(form.id)} disabled={loadingVersions}>{loadingVersions ? "Loading..." : "Refresh"}</Button>
              </div>
              <div className="space-y-2">
                {versions.length === 0 ? <p className="text-xs text-muted-foreground">No versions yet.</p> : versions.map((v) => (
                  <div key={v.id} className="flex items-center justify-between gap-2 rounded border px-2 py-2 text-xs">
                    <div><div className="font-medium">{new Date(v.createdAt).toLocaleString()}</div><div className="text-muted-foreground">{v.note || "Version"}</div></div>
                    {confirmAction?.kind === "rollback" && confirmAction.versionId === v.id ? (
                      <div className="flex items-center gap-2">
                        <Button size="sm" variant="outline" onClick={() => doRollback(v.id)}>Confirm rollback</Button>
                        <Button size="sm" variant="ghost" onClick={() => setConfirmAction(null)}>Cancel</Button>
                      </div>
                    ) : (
                      <Button size="sm" variant="outline" onClick={() => setConfirmAction({ kind: "rollback", versionId: v.id })}>Rollback</Button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Existing landing pages</CardTitle>
          <CardDescription>Preview before publishing. Publish/unpublish requires admin role.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {initial.length === 0 ? <p className="text-sm text-muted-foreground">No landing pages yet.</p> : initial.map((p: any) => (
            <div key={p.id} className="flex items-center justify-between rounded border p-3 gap-3">
              <div>
                <div className="font-medium">/lp/{p.slug}</div>
                <div className="text-xs text-muted-foreground">{p.title_en || "Untitled"} · <span className={p.status === "PUBLISHED" ? "text-emerald-700 font-medium" : "text-amber-700 font-medium"}>{p.status === "PUBLISHED" ? "Published" : "Draft"}</span></div>
              </div>
              <div className="flex flex-wrap gap-2 items-center">
                <Button size="sm" variant="outline" onClick={() => edit(p)}>Edit</Button>
                <Button size="sm" variant="ghost" asChild><a href={`/en/lp/${encodeURIComponent(p.slug)}?preview=1`} target="_blank" rel="noreferrer">Preview</a></Button>
                {confirmAction?.kind === "publish" && confirmAction.page.id === p.id ? (
                  <>
                    <Button size="sm" variant={p.status === "PUBLISHED" ? "destructive" : "default"} onClick={() => toggle(p)}>{p.status === "PUBLISHED" ? "Confirm unpublish" : "Confirm publish"}</Button>
                    <Button size="sm" variant="ghost" onClick={() => setConfirmAction(null)}>Cancel</Button>
                  </>
                ) : (
                  <Button size="sm" variant="ghost" onClick={() => setConfirmAction({ kind: "publish", page: p })}>{p.status === "PUBLISHED" ? "Unpublish" : "Publish"}</Button>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
