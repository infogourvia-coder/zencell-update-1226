"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  upsertPage,
  publishPage,
  listPageVersions,
  rollbackPageVersion,
  seedInitialWebsitePages,
} from "@/actions/cms/pages";
import { PlainSectionEditor, type EditableSection } from "@/components/cms/PlainSectionEditor";
import { MediaPickerDialog, type MediaItem } from "@/components/cms/MediaPickerDialog";

type Page = any;
type Ver = { id: string; createdAt: string | Date; note: string | null; createdBy: string | null };

const emptyForm = {
  slug: "",
  title_en: "",
  title_hi: "",
  seo_title_en: "",
  seo_title_hi: "",
  seo_desc_en: "",
  seo_desc_hi: "",
  og_image: "",
};

export function PagesAdmin({ initial, media = [] }: { initial: Page[]; media?: MediaItem[] }) {
  const [rows] = useState(initial);
  const [form, setForm] = useState<any>(emptyForm);
  const [sections, setSections] = useState<EditableSection[]>([]);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [versions, setVersions] = useState<Ver[]>([]);
  const [loadingVersions, setLoadingVersions] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [confirmAction, setConfirmAction] = useState<null | { kind: "publish"; page: any } | { kind: "rollback"; versionId: string }>(null);

  const loadVersions = async (pageId: string) => {
    setLoadingVersions(true);
    const res = await listPageVersions(pageId);
    setLoadingVersions(false);
    if ((res as any)?.error) { toast.error((res as any).error); return; }
    setVersions((res as any).data || []);
  };

  const edit = async (p: any) => {
    setMessage(null);
    setForm({
      id: p.id,
      slug: p.slug,
      title_en: p.title_en ?? "",
      title_hi: p.title_hi ?? "",
      seo_title_en: p.seo_title_en ?? "",
      seo_title_hi: p.seo_title_hi ?? "",
      seo_desc_en: p.seo_desc_en ?? "",
      seo_desc_hi: p.seo_desc_hi ?? "",
      og_image: p.og_image ?? "",
    });
    setSections(
      (p.sections ?? []).map((s: any, idx: number) => ({
        type: s.type,
        order: typeof s.order === "number" ? s.order : idx,
        enabled: s.enabled !== false,
        content: s.content && typeof s.content === "object" ? s.content : {},
      }))
    );
    await loadVersions(p.id);
  };

  const save = async (publish = false) => {
    setSaving(true);
    setMessage(null);
    const res = await upsertPage({
      id: form.id,
      slug: form.slug,
      title_en: form.title_en,
      title_hi: form.title_hi,
      seo_title_en: form.seo_title_en,
      seo_title_hi: form.seo_title_hi,
      seo_desc_en: form.seo_desc_en,
      seo_desc_hi: form.seo_desc_hi,
      og_image: form.og_image,
      status: publish ? "PUBLISHED" : "DRAFT",
      sections: sections.map((s, i) => ({ ...s, order: i })),
    });
    setSaving(false);
    if ((res as any)?.error) {
      setMessage({ type: "error", text: (res as any).error });
      toast.error((res as any).error);
      return;
    }
    toast.success(publish ? "Saved and publish requested (admin only)." : "Draft saved.");
    location.reload();
  };

  const seedDefaults = async () => {
    setSeeding(true);
    const res = await seedInitialWebsitePages();
    setSeeding(false);
    if ((res as any)?.error) {
      toast.error((res as any).error);
      return;
    }
    toast.success(`Seeded ${(res as any).created ?? 0} draft page(s)`);
    location.reload();
  };

  const togglePublish = async (p: any) => {
    setConfirmAction(null);
    const res = await publishPage(p.id, p.status !== "PUBLISHED");
    if ((res as any)?.error) { toast.error((res as any).error); setMessage({ type: "error", text: (res as any).error }); return; }
    toast.success(p.status === "PUBLISHED" ? "Page unpublished." : "Page published.");
    location.reload();
  };

  const doRollback = async (versionId: string) => {
    if (!form.id) return;
    setConfirmAction(null);
    const res = await rollbackPageVersion(form.id, versionId);
    if ((res as any)?.error) { toast.error((res as any).error); setMessage({ type: "error", text: (res as any).error }); return; }
    toast.success("Rolled back to draft");
    location.reload();
  };

  const previewHref = form.slug ? `/en/${encodeURIComponent(form.slug)}?preview=1` : null;

  return (
    <div className="grid gap-4 xl:grid-cols-[1.4fr_0.6fr]">
      <Card>
        <CardHeader>
          <CardTitle>{form.id ? `Edit /${form.slug}` : "Create page"}</CardTitle>
          <CardDescription>Use plain forms below — no JSON editing required. Save draft, preview, then publish (admin only).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {message ? (
            <div className={`rounded-md border px-3 py-2 text-sm ${message.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-red-200 bg-red-50 text-red-900"}`}>
              {message.text}
            </div>
          ) : null}

          <label className="block text-sm space-y-1">
            <span className="text-muted-foreground">Page slug (URL)</span>
            <Input placeholder="home, about, contact, export..." value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-sm"><span className="text-muted-foreground">Title (EN)</span><Input value={form.title_en} onChange={(e) => setForm({ ...form, title_en: e.target.value })} /></label>
            <label className="space-y-1 text-sm"><span className="text-muted-foreground">Title (HI)</span><Input value={form.title_hi} onChange={(e) => setForm({ ...form, title_hi: e.target.value })} /></label>
            <label className="space-y-1 text-sm"><span className="text-muted-foreground">SEO Title (EN)</span><Input value={form.seo_title_en} onChange={(e) => setForm({ ...form, seo_title_en: e.target.value })} /></label>
            <label className="space-y-1 text-sm"><span className="text-muted-foreground">SEO Title (HI)</span><Input value={form.seo_title_hi} onChange={(e) => setForm({ ...form, seo_title_hi: e.target.value })} /></label>
            <label className="space-y-1 text-sm"><span className="text-muted-foreground">SEO Description (EN)</span><Input value={form.seo_desc_en} onChange={(e) => setForm({ ...form, seo_desc_en: e.target.value })} /></label>
            <label className="space-y-1 text-sm"><span className="text-muted-foreground">SEO Description (HI)</span><Input value={form.seo_desc_hi} onChange={(e) => setForm({ ...form, seo_desc_hi: e.target.value })} /></label>
            <div className="space-y-1 text-sm sm:col-span-2">
              <span className="text-muted-foreground">OG Share Image URL</span>
              <div className="flex gap-2">
                <Input placeholder="https://..." value={form.og_image} onChange={(e) => setForm({ ...form, og_image: e.target.value })} />
                <MediaPickerDialog media={media} onSelect={(url) => setForm({ ...form, og_image: url })} />
              </div>
            </div>
          </div>

          <div className="border-t pt-4">
            <h3 className="mb-3 text-sm font-semibold">Page Sections</h3>
            <PlainSectionEditor sections={sections} onChange={setSections} media={media} />
          </div>

          <div className="flex flex-wrap gap-2 border-t pt-4">
            <Button onClick={() => save(false)} disabled={saving}>{saving ? "Saving..." : "Save draft"}</Button>
            <Button variant="outline" onClick={() => save(true)} disabled={saving}>{saving ? "Saving..." : "Save + Publish (admin)"}</Button>
            {form.id ? <Button variant="ghost" onClick={() => { setForm(emptyForm); setSections([]); setVersions([]); setMessage(null); }}>New</Button> : null}
            {previewHref ? <Button variant="ghost" asChild><a href={previewHref} target="_blank" rel="noreferrer">Preview (EN)</a></Button> : null}
            {form.slug ? <Button variant="ghost" asChild><a href={`/hi/${encodeURIComponent(form.slug)}?preview=1`} target="_blank" rel="noreferrer">Preview (HI)</a></Button> : null}
          </div>

          {form.id ? (
            <div className="rounded border p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">Version history</span>
                <Button size="sm" variant="ghost" onClick={() => loadVersions(form.id)} disabled={loadingVersions}>
                  {loadingVersions ? "Loading..." : "Refresh"}
                </Button>
              </div>
              {versions.length === 0 ? (
                <p className="text-xs text-muted-foreground">No versions yet.</p>
              ) : (
                versions.map((v) => (
                  <div key={v.id} className="flex items-center justify-between gap-2 rounded border px-2 py-2 text-xs">
                    <div>
                      <div className="font-medium">{new Date(v.createdAt).toLocaleString()}</div>
                      <div className="text-muted-foreground">{v.note || "Version"}</div>
                    </div>
                    {confirmAction?.kind === "rollback" && confirmAction.versionId === v.id ? (
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={() => doRollback(v.id)}>Confirm</Button>
                        <Button size="sm" variant="ghost" onClick={() => setConfirmAction(null)}>Cancel</Button>
                      </div>
                    ) : (
                      <Button size="sm" variant="outline" onClick={() => setConfirmAction({ kind: "rollback", versionId: v.id })}>Rollback</Button>
                    )}
                  </div>
                ))
              )}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card className="h-fit">
        <CardHeader className="space-y-2">
          <CardTitle>Existing pages ({rows.length})</CardTitle>
          <Button size="sm" variant="outline" onClick={seedDefaults} disabled={seeding}>
            {seeding ? "Seeding..." : "Seed initial website pages"}
          </Button>
        </CardHeader>
        <CardContent className="space-y-2">
          {rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">No pages yet. Click “Seed initial website pages” above to populate drafts.</p>
          ) : (
            rows.map((p: any) => (
              <div key={p.id} className="rounded border p-3 space-y-2">
                <div>
                  <div className="font-medium">/{p.slug}</div>
                  <div className="text-xs text-muted-foreground">
                    {p.title_en || "Untitled"} ·{" "}
                    <span className={p.status === "PUBLISHED" ? "text-emerald-700 font-medium" : "text-amber-700 font-medium"}>
                      {p.status === "PUBLISHED" ? "Published" : "Draft"}
                    </span>{" "}
                    · {p.sections?.length ?? 0} sections
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => edit(p)}>Edit</Button>
                  <Button size="sm" variant="ghost" asChild>
                    <a href={`/en/${encodeURIComponent(p.slug)}?preview=1`} target="_blank" rel="noreferrer">Preview</a>
                  </Button>
                  {confirmAction?.kind === "publish" && confirmAction.page.id === p.id ? (
                    <>
                      <Button size="sm" variant={p.status === "PUBLISHED" ? "destructive" : "default"} onClick={() => togglePublish(p)}>
                        Confirm
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setConfirmAction(null)}>Cancel</Button>
                    </>
                  ) : (
                    <Button size="sm" variant="ghost" onClick={() => setConfirmAction({ kind: "publish", page: p })}>
                      {p.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
