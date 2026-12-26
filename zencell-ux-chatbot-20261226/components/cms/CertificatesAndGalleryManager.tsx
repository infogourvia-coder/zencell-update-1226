"use client";

import { useRef, useState } from "react";
import { Eye, EyeOff, FileText, Plus, RefreshCw, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { MediaPickerDialog, type MediaItem } from "@/components/cms/MediaPickerDialog";
import {
  enforceCertificateRules,
  type CertificateItem,
  type GalleryPhoto,
} from "@/lib/trust-settings";

async function uploadMediaFile(file: File, alt: string): Promise<string> {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("folder", "images");
  fd.append("alt_en", alt.trim() || "Zencell Healthcare document");
  const res = await fetch("/api/admin/media/upload", { method: "POST", body: fd });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.data?.url) {
    throw new Error(data?.error || "Upload failed");
  }
  return data.data.url as string;
}

export function CertificatesAndGalleryManager({
  certificates,
  setCertificates,
  gallery,
  setGallery,
  media,
}: {
  certificates: CertificateItem[];
  setCertificates: React.Dispatch<React.SetStateAction<CertificateItem[]>>;
  gallery: GalleryPhoto[];
  setGallery: React.Dispatch<React.SetStateAction<GalleryPhoto[]>>;
  media: MediaItem[];
}) {
  const [galleryAlt, setGalleryAlt] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [replacePhotoIdx, setReplacePhotoIdx] = useState<number | null>(null);
  const [uploadingCertId, setUploadingCertId] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const replacePhotoInputRef = useRef<HTMLInputElement | null>(null);

  const handleAddPhoto = async (file: File) => {
    setUploadingPhoto(true);
    try {
      const alt = galleryAlt.trim() || "Zencell Healthcare plant and team photo";
      const url = await uploadMediaFile(file, alt);
      setGallery((prev) => [...prev, { url, alt, hidden: false }]);
      setGalleryAlt("");
      toast.success("Photo uploaded. Click Save settings to publish.");
    } catch (err: any) {
      toast.error(err?.message || "Photo upload failed");
    } finally {
      setUploadingPhoto(false);
      if (photoInputRef.current) photoInputRef.current.value = "";
    }
  };

  const handleReplacePhoto = async (idx: number, file: File) => {
    setUploadingPhoto(true);
    try {
      const alt = gallery[idx]?.alt || "Zencell Healthcare plant photo";
      const url = await uploadMediaFile(file, alt);
      setGallery((prev) => prev.map((p, i) => (i === idx ? { ...p, url } : p)));
      toast.success("Photo replaced. Click Save settings to persist.");
    } catch (err: any) {
      toast.error(err?.message || "Replace failed");
    } finally {
      setUploadingPhoto(false);
      setReplacePhotoIdx(null);
      if (replacePhotoInputRef.current) replacePhotoInputRef.current.value = "";
    }
  };

  const addBlankCert = () => {
    const id = `cert-${Date.now()}`;
    setCertificates((prev) => [
      ...prev,
      {
        id,
        title: "",
        number: "",
        issuer: "",
        validity: "",
        status: "certified",
        fileUrl: "",
        markUrl: "",
        published: false,
      },
    ]);
  };

  const updateCert = (id: string, patch: Partial<CertificateItem>) => {
    setCertificates((prev) =>
      prev.map((c) => (c.id === id ? enforceCertificateRules({ ...c, ...patch }) : c))
    );
  };

  const handleCertUpload = async (id: string, field: "fileUrl" | "markUrl", file: File) => {
    const cert = certificates.find((c) => c.id === id);
    setUploadingCertId(`${id}-${field}`);
    try {
      const alt = cert?.title || "Certificate document";
      const url = await uploadMediaFile(file, alt);
      updateCert(id, { [field]: url });
      toast.success("Uploaded. Click Save settings to persist.");
    } catch (err: any) {
      toast.error(err?.message || "Upload failed");
    } finally {
      setUploadingCertId(null);
    }
  };

  return (
    <>
      {/* Certificates Manager */}
      <Card id="certificates">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Certificates &amp; Compliance Cards</CardTitle>
            <CardDescription>
              Only items marked Published appear on /quality-compliance and /approvals. WHO entries are locked to &ldquo;Applied&rdquo; status. Supply original marks only — never draw or download logos.
            </CardDescription>
          </div>
          <Button type="button" size="sm" variant="outline" onClick={addBlankCert}>
            <Plus className="mr-1.5 h-3.5 w-3.5" /> Add certificate
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {certificates.length === 0 ? (
            <p className="rounded-md border border-dashed p-4 text-center text-xs text-muted-foreground">
              No certificates added yet. Nothing is shown on public pages until you add and publish an entry.
            </p>
          ) : (
            certificates.map((cert) => {
              const isWho = /\bwho\b/i.test(cert.title) || /\bwho\b/i.test(cert.issuer || "");
              return (
                <div key={cert.id} className="space-y-3 rounded-lg border bg-card p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        cert.published
                          ? "bg-emerald-100 text-emerald-900"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {cert.published ? "Published" : "Hidden / Draft"}
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => updateCert(cert.id, { published: !cert.published })}
                      >
                        {cert.published ? (
                          <>
                            <EyeOff className="mr-1.5 h-3.5 w-3.5" /> Hide
                          </>
                        ) : (
                          <>
                            <Eye className="mr-1.5 h-3.5 w-3.5" /> Publish
                          </>
                        )}
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label="Delete certificate"
                        onClick={() =>
                          setCertificates((prev) => prev.filter((item) => item.id !== cert.id))
                        }
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    <label className="space-y-1 text-xs">
                      <span className="text-muted-foreground">
                        Title (use exact standard, e.g. ISO 9001:2015)
                      </span>
                      <Input
                        value={cert.title}
                        onChange={(e) => updateCert(cert.id, { title: e.target.value })}
                        placeholder="e.g. Form-25 Drug Licence or WHO-GMP (Applied)"
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="text-muted-foreground">Certificate / Licence Number</span>
                      <Input
                        value={cert.number || ""}
                        onChange={(e) => updateCert(cert.id, { number: e.target.value })}
                        placeholder="Exact number as printed"
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="text-muted-foreground">Issuer</span>
                      <Input
                        value={cert.issuer || ""}
                        onChange={(e) => updateCert(cert.id, { issuer: e.target.value })}
                        placeholder="Issuing body"
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="text-muted-foreground">Validity</span>
                      <Input
                        value={cert.validity || ""}
                        onChange={(e) => updateCert(cert.id, { validity: e.target.value })}
                        placeholder="e.g. Valid until DD/MM/YYYY"
                      />
                    </label>
                  </div>

                  <div className="grid gap-3 md:grid-cols-3">
                    <label className="space-y-1 text-xs">
                      <span className="text-muted-foreground">Status</span>
                      <select
                        value={isWho ? "applied" : cert.status}
                        disabled={isWho}
                        onChange={(e) =>
                          updateCert(cert.id, {
                            status: e.target.value === "applied" ? "applied" : "certified",
                          })
                        }
                        className="flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                      >
                        <option value="certified">Published (Issued)</option>
                        <option value="applied">Applied (Pending)</option>
                      </select>
                      {isWho ? (
                        <p className="text-[11px] text-amber-700">
                          WHO entries are locked to &ldquo;Applied&rdquo;.
                        </p>
                      ) : null}
                    </label>

                    <div className="space-y-1 text-xs">
                      <span className="text-muted-foreground">Certificate file (image / PDF URL)</span>
                      <div className="flex gap-1.5">
                        <Input
                          value={cert.fileUrl || ""}
                          onChange={(e) => updateCert(cert.id, { fileUrl: e.target.value })}
                          placeholder="Upload or paste URL"
                          className="h-9"
                        />
                        <label className="inline-flex h-9 cursor-pointer items-center justify-center rounded-md border px-2.5 text-xs hover:bg-muted">
                          <Upload className="h-3.5 w-3.5" />
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="hidden"
                            disabled={uploadingCertId === `${cert.id}-fileUrl`}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) handleCertUpload(cert.id, "fileUrl", file);
                            }}
                          />
                        </label>
                        <MediaPickerDialog
                          media={media}
                          triggerLabel="Pick"
                          onSelect={(url) => updateCert(cert.id, { fileUrl: url })}
                        />
                      </div>
                    </div>

                    <div className="space-y-1 text-xs">
                      <span className="text-muted-foreground">
                        Supplied original mark (optional)
                      </span>
                      <div className="flex gap-1.5">
                        <Input
                          value={cert.markUrl || ""}
                          onChange={(e) => updateCert(cert.id, { markUrl: e.target.value })}
                          placeholder="Owner-supplied mark only"
                          className="h-9"
                        />
                        <label className="inline-flex h-9 cursor-pointer items-center justify-center rounded-md border px-2.5 text-xs hover:bg-muted">
                          <Upload className="h-3.5 w-3.5" />
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="hidden"
                            disabled={uploadingCertId === `${cert.id}-markUrl`}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) handleCertUpload(cert.id, "markUrl", file);
                            }}
                          />
                        </label>
                      </div>
                    </div>
                  </div>

                  {cert.fileUrl ? (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <FileText className="h-3.5 w-3.5" />
                      <a
                        href={cert.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="truncate underline hover:text-primary"
                      >
                        {cert.fileUrl}
                      </a>
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* Plant & Team Photo Gallery Manager */}
      <Card id="gallery">
        <CardHeader>
          <CardTitle>Plant &amp; Team Photo Gallery</CardTitle>
          <CardDescription>
            Hidden on public About, Contact, and Quality pages until at least one visible real photo is uploaded and saved.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <input
            ref={replacePhotoInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file && replacePhotoIdx !== null) handleReplacePhoto(replacePhotoIdx, file);
            }}
          />
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <label className="flex-1 space-y-1 text-sm">
              <span className="text-muted-foreground">Photo alt text</span>
              <Input
                value={galleryAlt}
                onChange={(e) => setGalleryAlt(e.target.value)}
                placeholder="e.g. Zencell Healthcare manufacturing block"
              />
            </label>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleAddPhoto(file);
              }}
            />
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={uploadingPhoto}
                onClick={() => photoInputRef.current?.click()}
              >
                <Upload className="mr-1.5 h-3.5 w-3.5" />
                {uploadingPhoto ? "Uploading..." : "Upload photo"}
              </Button>
              <MediaPickerDialog
                media={media}
                triggerLabel="Add from library"
                onSelect={(url) =>
                  setGallery((prev) => [
                    ...prev,
                    { url, alt: galleryAlt.trim() || "Zencell Healthcare facility", hidden: false },
                  ])
                }
              />
            </div>
          </div>

          {gallery.length === 0 ? (
            <p className="rounded-md border border-dashed p-4 text-center text-xs text-muted-foreground">
              No real plant or team photos added yet. The public gallery section remains hidden.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {gallery.map((photo, idx) => (
                <div
                  key={`${photo.url}-${idx}`}
                  className={`space-y-2 rounded-md border p-2.5 ${photo.hidden ? "opacity-60" : ""}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photo.url}
                    alt={photo.alt || "Facility photo"}
                    className="h-32 w-full rounded bg-muted object-cover"
                  />
                  <Input
                    value={photo.alt}
                    onChange={(e) =>
                      setGallery((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, alt: e.target.value } : item))
                      )
                    }
                    placeholder="Alt text"
                    className="h-8 text-xs"
                  />
                  <div className="flex items-center justify-between gap-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-8 px-2 text-xs"
                      onClick={() => {
                        setReplacePhotoIdx(idx);
                        replacePhotoInputRef.current?.click();
                      }}
                    >
                      <RefreshCw className="mr-1 h-3 w-3" /> Replace
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-8 px-2 text-xs"
                      onClick={() =>
                        setGallery((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, hidden: !item.hidden } : item
                          )
                        )
                      }
                    >
                      {photo.hidden ? (
                        <>
                          <Eye className="mr-1 h-3 w-3" /> Show
                        </>
                      ) : (
                        <>
                          <EyeOff className="mr-1 h-3 w-3" /> Hide
                        </>
                      )}
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      aria-label="Remove photo"
                      onClick={() => setGallery((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
