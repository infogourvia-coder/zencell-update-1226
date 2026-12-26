"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { deleteMedia } from "@/actions/cms/media";

type Msg = { type: "success" | "error"; text: string } | null;

function formatBytes(bytes?: number | null) {
  if (!bytes || bytes <= 0) return "—";
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(2) + " MB";
}

export function MediaAdmin({ initial }: { initial: any[] }) {
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  const [file, setFile] = useState<File | null>(null);
  const [altEn, setAltEn] = useState("");
  const [altHi, setAltHi] = useState("");
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [msg, setMsg] = useState<Msg>(null);

  const copyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("URL copied");
      setMsg({ type: "success", text: "File URL copied to clipboard." });
    } catch {
      try {
        const ta = document.createElement("textarea");
        ta.value = url;
        ta.style.position = "fixed";
        ta.style.left = "-9999px";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        toast.success("URL copied");
        setMsg({ type: "success", text: "File URL copied to clipboard." });
      } catch {
        toast.error("Could not copy URL");
        setMsg({ type: "error", text: "Could not copy URL. Please copy it manually." });
      }
    }
  };

  const upload = async () => {
    setMsg(null);
    if (!file) { const t = "Pick a file to upload."; toast.error(t); setMsg({ type: "error", text: t }); return; }
    if (!altEn.trim()) { const t = "English alt text is required."; toast.error(t); setMsg({ type: "error", text: t }); return; }
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "images");
      fd.append("alt_en", altEn.trim());
      if (altHi.trim()) fd.append("alt_hi", altHi.trim());

      const res = await fetch("/api/admin/media/upload", { method: "POST", body: fd });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || "Upload failed");

      const created = json?.data;
      if (created) setRows((prev) => [created, ...prev]);
      setFile(null);
      setAltEn("");
      setAltHi("");
      const input = document.getElementById("media-file-input") as HTMLInputElement | null;
      if (input) input.value = "";
      toast.success("Uploaded");
      setMsg({ type: "success", text: "Image uploaded successfully." });
      router.refresh();
    } catch (e: any) {
      const t = e?.message || "Upload failed";
      toast.error(t);
      setMsg({ type: "error", text: t });
    } finally {
      setLoading(false);
    }
  };

  const onDelete = async (id: string) => {
    if (!confirm("Delete this media record?")) return;
    setMsg(null);
    setDeletingId(id);
    try {
      const res = await deleteMedia(id);
      if ((res as any)?.error) throw new Error((res as any).error);
      setRows((prev) => prev.filter((r) => r.id !== id));
      toast.success("Deleted");
      setMsg({ type: "success", text: "Media record deleted." });
      router.refresh();
    } catch (e: any) {
      const t = e?.message || "Delete failed";
      toast.error(t);
      setMsg({ type: "error", text: t });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card>
        <CardHeader><CardTitle>Upload media</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {msg && (
            <div className={`rounded-md border px-3 py-2 text-sm ${msg.type === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-green-200 bg-green-50 text-green-800"}`}>
              {msg.text}
            </div>
          )}
          <Input id="media-file-input" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setMsg(null); }} />
          <p className="text-xs text-muted-foreground">Use clear file names; uploaded images are optimized to WebP.</p>
          <Input placeholder="Alt text (English) *" value={altEn} onChange={(e) => setAltEn(e.target.value)} />
          <Input placeholder="Alt text (Hindi, optional)" value={altHi} onChange={(e) => setAltHi(e.target.value)} />
          <p className="text-xs text-muted-foreground">Alt text is required for accessibility and SEO.</p>
          <Button onClick={upload} disabled={loading}>{loading ? "Uploading..." : "Upload image"}</Button>
          <p className="text-xs text-muted-foreground">Uploads via /api/admin/media/upload (admin/manager). Images are validated, resized (max 1600px), and stored as WebP with required alt text.</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Media records</CardTitle></CardHeader>
        <CardContent className="space-y-2 max-h-[60vh] overflow-auto">
          {rows.length === 0 ? <p className="text-sm text-muted-foreground">No media records.</p> : rows.map((m: any) => (
            <div key={m.id} className="rounded border p-3 text-sm space-y-2">
              <div className="font-medium break-all">{m.file_name || m.key}</div>
              <div className="text-xs text-muted-foreground break-all"><span className="font-medium text-foreground/70">Key:</span> {m.key || "—"}</div>
              <div className="text-xs text-muted-foreground break-all"><span className="font-medium text-foreground/70">URL:</span> {m.url || "—"}</div>
              <div className="text-xs text-muted-foreground">
                <span className="font-medium text-foreground/70">Size:</span> {formatBytes(m.size_bytes)}{" "}
                <span className="mx-1">·</span>
                <span className="font-medium text-foreground/70">Type:</span> {m.mime || "—"}
              </div>
              {m.alt_en && <div className="text-xs text-muted-foreground"><span className="font-medium text-foreground/70">Alt (EN):</span> {m.alt_en}</div>}
              {m.alt_hi && <div className="text-xs text-muted-foreground"><span className="font-medium text-foreground/70">Alt (HI):</span> {m.alt_hi}</div>}
              <div className="flex flex-wrap gap-2 pt-1">
                {m.url ? (
                  <Button asChild variant="outline" size="sm">
                    <a href={m.url} target="_blank" rel="noreferrer">Open file</a>
                  </Button>
                ) : (
                  <Button variant="outline" size="sm" disabled>Open file</Button>
                )}
                <Button variant="secondary" size="sm" onClick={() => copyUrl(m.url || "")} disabled={!m.url}>Copy URL</Button>
                <Button variant="destructive" size="sm" onClick={() => onDelete(m.id)} disabled={deletingId === m.id}>
                  {deletingId === m.id ? "Deleting..." : "Delete"}
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
