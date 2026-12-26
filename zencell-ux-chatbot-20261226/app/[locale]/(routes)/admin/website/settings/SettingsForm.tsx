"use client";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { upsertSiteSettings } from "@/actions/cms/site-settings";
import { MediaPickerDialog, type MediaItem } from "@/components/cms/MediaPickerDialog";
import { CertificatesAndGalleryManager } from "@/components/cms/CertificatesAndGalleryManager";
import {
  DEFAULT_FOOTER_LEGAL_LINKS,
  DEFAULT_HEADER_MENU,
  normalizeMenuItems,
  type CmsMenuItem,
} from "@/lib/cms-defaults";
import {
  SUGGESTED_DRUG_LICENCES,
  SUGGESTED_PLANT_ADDRESS,
  normalizeConfirmedFields,
  type CertificateItem,
  type GalleryPhoto,
} from "@/lib/trust-settings";

export function SettingsForm({ initial, media = [] }: { initial: any; media?: MediaItem[] }) {
  const [form, setForm] = useState({
    brand_name: initial?.brand_name ?? "Zencell Healthcare",
    logo_url: initial?.logo_url ?? "/zencell-logo.png",
    topbar_tagline_en: initial?.topbar_tagline_en ?? "",
    topbar_tagline_hi: initial?.topbar_tagline_hi ?? "",
    header_subtitle_en: initial?.header_subtitle_en ?? "",
    header_subtitle_hi: initial?.header_subtitle_hi ?? "",
    footer_about_en: initial?.footer_about_en ?? "",
    footer_about_hi: initial?.footer_about_hi ?? "",
    footer_note_en: initial?.footer_note_en ?? "",
    footer_note_hi: initial?.footer_note_hi ?? "",
    business_hours_en: initial?.business_hours_en ?? "",
    business_hours_hi: initial?.business_hours_hi ?? "",
    default_og_image: initial?.default_og_image ?? "",
    phone: initial?.phone ?? "",
    whatsapp: initial?.whatsapp ?? "",
    email: initial?.email ?? "",
    address: initial?.address ?? "",
    gstin: initial?.gstin ?? "",
    drug_license_no: initial?.drug_license_no ?? "",
    fssai_no: initial?.fssai_no ?? "",
    gtm_id: initial?.gtm_id ?? "",
    ga4_id: initial?.ga4_id ?? "",
    google_ads_id: initial?.google_ads_id ?? "",
    meta_pixel_id: initial?.meta_pixel_id ?? "",
    turnstile_site_key: initial?.turnstile_site_key ?? "",
    catalogue_url: initial?.catalogue_url ?? "",
    contact_cta_label: initial?.contact_cta_label ?? "Get Franchise Details",
  });
  const [headerMenu, setHeaderMenu] = useState<CmsMenuItem[]>(
    normalizeMenuItems(initial?.header_menu, DEFAULT_HEADER_MENU)
  );
  const [footerLinks, setFooterLinks] = useState<CmsMenuItem[]>(
    normalizeMenuItems(initial?.footer_links, DEFAULT_FOOTER_LEGAL_LINKS)
  );
  const initialConfirmed = normalizeConfirmedFields(initial?.confirmed_fields);
  const [confirmed, setConfirmed] = useState({
    address: initialConfirmed.address,
    drug_license_no: initialConfirmed.drug_license_no,
    gstin: initialConfirmed.gstin,
    fssai_no: initialConfirmed.fssai_no,
    email: initialConfirmed.email,
  });
  const [gallery, setGallery] = useState<GalleryPhoto[]>(initialConfirmed.gallery);
  const [certificates, setCertificates] = useState<CertificateItem[]>(initialConfirmed.certificates);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const set = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v }));

  const toggleConfirmed = (k: keyof typeof confirmed) =>
    setConfirmed((p) => ({ ...p, [k]: !p[k] }));

  const save = async () => {
    setSaving(true);
    setMessage(null);
    const res = await upsertSiteSettings({
      ...form,
      header_menu: headerMenu.filter((m) => m.label_en.trim() && m.href.trim()),
      footer_links: footerLinks.filter((m) => m.label_en.trim() && m.href.trim()),
      confirmed_fields: {
        ...confirmed,
        gallery: gallery.filter((g) => g.url.trim()),
        certificates: certificates.filter((c) => c.title.trim()),
      },
    });
    setSaving(false);
    if ((res as any)?.error) {
      setMessage({ type: "error", text: (res as any).error });
      toast.error((res as any).error);
      return;
    }
    setMessage({ type: "success", text: "Settings saved. Live site updated." });
    toast.success("Settings saved");
  };

  const field = (key: keyof typeof form, label: string, placeholder = "") => (
    <label className="space-y-1 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <Input value={(form as any)[key]} onChange={(e) => set(key, e.target.value)} placeholder={placeholder} />
    </label>
  );

  const renderMenuEditor = (
    title: string,
    items: CmsMenuItem[],
    setItems: React.Dispatch<React.SetStateAction<CmsMenuItem[]>>
  ) => (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">{title}</CardTitle>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setItems([...items, { label_en: "", label_hi: "", href: "/" }])}
        >
          <Plus className="mr-1 h-3.5 w-3.5" /> Add link
        </Button>
      </CardHeader>
      <CardContent className="space-y-2">
        {items.map((item, idx) => (
          <div key={idx} className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
            <Input
              placeholder="Label (EN)"
              value={item.label_en}
              onChange={(e) => setItems(items.map((m, i) => (i === idx ? { ...m, label_en: e.target.value } : m)))}
            />
            <Input
              placeholder="Label (HI)"
              value={item.label_hi ?? ""}
              onChange={(e) => setItems(items.map((m, i) => (i === idx ? { ...m, label_hi: e.target.value } : m)))}
            />
            <Input
              placeholder="/path"
              value={item.href}
              onChange={(e) => setItems(items.map((m, i) => (i === idx ? { ...m, href: e.target.value } : m)))}
            />
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={() => setItems(items.filter((_, i) => i !== idx))}
              aria-label="Remove link"
            >
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </div>
        ))}
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-4">
      {message ? (
        <div className={`rounded-md border px-3 py-2 text-sm ${message.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-red-200 bg-red-50 text-red-900"}`}>
          {message.text}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Brand, Logo &amp; Contact</CardTitle>
          <CardDescription>Shown across header, footer, and contact areas.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {field("brand_name", "Brand name", "Zencell Healthcare")}
            {field("contact_cta_label", "Primary CTA label", "Get Franchise Details")}
            <div className="space-y-1 text-sm md:col-span-2">
              <span className="text-muted-foreground">Logo URL</span>
              <div className="flex gap-2">
                <Input value={form.logo_url} onChange={(e) => set("logo_url", e.target.value)} />
                <MediaPickerDialog media={media} onSelect={(url) => set("logo_url", url)} triggerLabel="Pick logo" />
              </div>
            </div>
            <div className="space-y-1 text-sm md:col-span-2">
              <span className="text-muted-foreground">Default OG Image URL</span>
              <div className="flex gap-2">
                <Input value={form.default_og_image} onChange={(e) => set("default_og_image", e.target.value)} placeholder="https://..." />
                <MediaPickerDialog media={media} onSelect={(url) => set("default_og_image", url)} triggerLabel="Pick OG image" />
              </div>
            </div>
            {field("phone", "Phone", "+91...")}
            {field("whatsapp", "WhatsApp number", "91XXXXXXXXXX")}
            <div className="space-y-1.5 text-sm">
              <span className="text-muted-foreground">Business Email</span>
              <Input value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="info@zencellhealthcare.com" />
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={confirmed.email}
                  onChange={() => toggleConfirmed("email")}
                  className="h-3.5 w-3.5 rounded border-slate-300"
                />
                Confirmed for public display
              </label>
            </div>
            {field("catalogue_url", "Catalogue URL", "https://...")}
            {field("topbar_tagline_en", "Topbar tagline (EN)")}
            {field("topbar_tagline_hi", "Topbar tagline (HI)")}
            {field("header_subtitle_en", "Header subtitle (EN)")}
            {field("header_subtitle_hi", "Header subtitle (HI)")}
            {field("business_hours_en", "Business hours (EN)", "Mon–Sat, 9:30 AM – 6:30 PM")}
            {field("business_hours_hi", "Business hours (HI)")}
          </div>
          <div className="space-y-1.5 text-sm block">
            <span className="text-muted-foreground">Plant Address (to confirm before publishing)</span>
            <Textarea
              value={form.address}
              onChange={(e) => set("address", e.target.value)}
              placeholder={SUGGESTED_PLANT_ADDRESS}
            />
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={confirmed.address}
                onChange={() => toggleConfirmed("address")}
                className="h-3.5 w-3.5 rounded border-slate-300"
              />
              Confirmed for public display (shown in Footer, About &amp; Contact)
            </label>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="space-y-1 text-sm block"><span className="text-muted-foreground">Footer About (EN)</span><Textarea value={form.footer_about_en} onChange={(e) => set("footer_about_en", e.target.value)} /></label>
            <label className="space-y-1 text-sm block"><span className="text-muted-foreground">Footer About (HI)</span><Textarea value={form.footer_about_hi} onChange={(e) => set("footer_about_hi", e.target.value)} /></label>
            <label className="space-y-1 text-sm block"><span className="text-muted-foreground">Footer Note (EN)</span><Textarea value={form.footer_note_en} onChange={(e) => set("footer_note_en", e.target.value)} /></label>
            <label className="space-y-1 text-sm block"><span className="text-muted-foreground">Footer Note (HI)</span><Textarea value={form.footer_note_hi} onChange={(e) => set("footer_note_hi", e.target.value)} /></label>
          </div>
        </CardContent>
      </Card>

      {renderMenuEditor("Header Menu", headerMenu, setHeaderMenu)}
      {renderMenuEditor("Footer Legal Links", footerLinks, setFooterLinks)}

      <Card>
        <CardHeader>
          <CardTitle>Legal &amp; Compliance IDs</CardTitle>
          <CardDescription>
            Each field stays hidden on public pages until you verify it and tick &ldquo;Confirmed for public display&rdquo;.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5 text-sm">
            <span className="text-muted-foreground">GSTIN</span>
            <Input value={form.gstin} onChange={(e) => set("gstin", e.target.value)} placeholder="Verified GSTIN" />
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={confirmed.gstin}
                onChange={() => toggleConfirmed("gstin")}
                className="h-3.5 w-3.5 rounded border-slate-300"
              />
              Confirmed for public display
            </label>
          </div>
          <div className="space-y-1.5 text-sm">
            <span className="text-muted-foreground">Drug licence numbers</span>
            <Input
              value={form.drug_license_no}
              onChange={(e) => set("drug_license_no", e.target.value)}
              placeholder={SUGGESTED_DRUG_LICENCES}
            />
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={confirmed.drug_license_no}
                onChange={() => toggleConfirmed("drug_license_no")}
                className="h-3.5 w-3.5 rounded border-slate-300"
              />
              Confirmed for public display
            </label>
          </div>
          <div className="space-y-1.5 text-sm">
            <span className="text-muted-foreground">FSSAI no. (optional)</span>
            <Input value={form.fssai_no} onChange={(e) => set("fssai_no", e.target.value)} placeholder="Verified FSSAI no." />
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={confirmed.fssai_no}
                onChange={() => toggleConfirmed("fssai_no")}
                className="h-3.5 w-3.5 rounded border-slate-300"
              />
              Confirmed for public display
            </label>
          </div>
        </CardContent>
      </Card>

      <CertificatesAndGalleryManager
        certificates={certificates}
        setCertificates={setCertificates}
        gallery={gallery}
        setGallery={setGallery}
        media={media}
      />

      <Card>
        <CardHeader>
          <CardTitle>Tracking &amp; Anti-Spam</CardTitle>
          <CardDescription>
            Environment variables (NEXT_PUBLIC_GTM_ID, NEXT_PUBLIC_GA4_ID, NEXT_PUBLIC_GOOGLE_ADS_ID, NEXT_PUBLIC_META_PIXEL_ID) take priority when set.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          {field("gtm_id", "GTM ID")}
          {field("ga4_id", "GA4 ID")}
          {field("google_ads_id", "Google Ads ID")}
          {field("meta_pixel_id", "Meta Pixel ID")}
          {field("turnstile_site_key", "Cloudflare Turnstile site key")}
        </CardContent>
      </Card>

      <Button onClick={save} disabled={saving}>{saving ? "Saving..." : "Save settings"}</Button>
    </div>
  );
}
