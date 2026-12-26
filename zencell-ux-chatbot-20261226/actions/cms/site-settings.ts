"use server";
import { prismadb } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { writeAuditLog } from "@/lib/audit-log";
import { z } from "zod";

export async function getSiteSettings() {
  return prismadb.web_SiteSettings.findUnique({ where: { key: "main" } });
}

const schema = z.object({
  brand_name: z.string().trim().max(200).optional().nullable(),
  phone: z.string().trim().max(100).optional().nullable(),
  whatsapp: z.string().trim().max(100).optional().nullable(),
  email: z.string().trim().email().max(200).optional().nullable().or(z.literal("")),
  address: z.string().trim().max(2000).optional().nullable(),
  gstin: z.string().trim().max(50).optional().nullable(),
  drug_license_no: z.string().trim().max(100).optional().nullable(),
  fssai_no: z.string().trim().max(100).optional().nullable(),
  gtm_id: z.string().trim().max(100).optional().nullable(),
  ga4_id: z.string().trim().max(100).optional().nullable(),
  google_ads_id: z.string().trim().max(100).optional().nullable(),
  meta_pixel_id: z.string().trim().max(100).optional().nullable(),
  turnstile_site_key: z.string().trim().max(200).optional().nullable(),
  catalogue_url: z.string().trim().max(1000).optional().nullable().or(z.literal("")),
  contact_cta_label: z.string().trim().max(100).optional().nullable(),
  logo_url: z.string().trim().max(1000).optional().nullable().or(z.literal("")),
  topbar_tagline_en: z.string().trim().max(300).optional().nullable(),
  topbar_tagline_hi: z.string().trim().max(300).optional().nullable(),
  header_subtitle_en: z.string().trim().max(200).optional().nullable(),
  header_subtitle_hi: z.string().trim().max(200).optional().nullable(),
  footer_about_en: z.string().trim().max(1000).optional().nullable(),
  footer_about_hi: z.string().trim().max(1000).optional().nullable(),
  footer_note_en: z.string().trim().max(1000).optional().nullable(),
  footer_note_hi: z.string().trim().max(1000).optional().nullable(),
  business_hours_en: z.string().trim().max(300).optional().nullable(),
  business_hours_hi: z.string().trim().max(300).optional().nullable(),
  default_og_image: z.string().trim().max(1000).optional().nullable().or(z.literal("")),
  header_menu: z
    .array(
      z.object({
        label_en: z.string().trim().min(1).max(80),
        label_hi: z.string().trim().max(80).optional().nullable(),
        href: z.string().trim().min(1).max(300),
      })
    )
    .max(20)
    .optional()
    .nullable(),
  footer_links: z
    .array(
      z.object({
        label_en: z.string().trim().min(1).max(80),
        label_hi: z.string().trim().max(80).optional().nullable(),
        href: z.string().trim().min(1).max(300),
      })
    )
    .max(20)
    .optional()
    .nullable(),
  confirmed_fields: z
    .object({
      address: z.boolean().optional(),
      drug_license_no: z.boolean().optional(),
      gstin: z.boolean().optional(),
      fssai_no: z.boolean().optional(),
      email: z.boolean().optional(),
      gallery: z
        .array(
          z.object({
            url: z.string().trim().min(1).max(1000),
            alt: z.string().trim().max(300).optional().default(""),
            hidden: z.boolean().optional(),
          })
        )
        .max(30)
        .optional(),
      certificates: z
        .array(
          z.object({
            id: z.string().trim().min(1).max(100),
            title: z.string().trim().min(1).max(200),
            number: z.string().trim().max(150).optional().nullable(),
            issuer: z.string().trim().max(200).optional().nullable(),
            validity: z.string().trim().max(120).optional().nullable(),
            status: z.enum(["certified", "applied"]).optional().default("certified"),
            fileUrl: z.string().trim().max(1000).optional().nullable(),
            markUrl: z.string().trim().max(1000).optional().nullable(),
            published: z.boolean().optional().default(false),
          })
        )
        .max(30)
        .optional(),
    })
    .optional()
    .nullable(),
});

const clean = (v?: string | null) => {
  const s = (v ?? "").trim();
  return s ? s : null;
};

export async function upsertSiteSettings(raw: unknown) {
  let actor;
  try {
    actor = await requireRole(["admin"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return { error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { error: "Forbidden" };
    throw e;
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { error: "Invalid settings" };
  const d = parsed.data;
  const data = {
    brand_name: clean(d.brand_name),
    phone: clean(d.phone),
    whatsapp: clean(d.whatsapp),
    email: clean(d.email),
    address: clean(d.address),
    gstin: clean(d.gstin),
    drug_license_no: clean(d.drug_license_no),
    fssai_no: clean(d.fssai_no),
    gtm_id: clean(d.gtm_id),
    ga4_id: clean(d.ga4_id),
    google_ads_id: clean(d.google_ads_id),
    meta_pixel_id: clean(d.meta_pixel_id),
    turnstile_site_key: clean(d.turnstile_site_key),
    catalogue_url: clean(d.catalogue_url),
    contact_cta_label: clean(d.contact_cta_label),
    logo_url: clean(d.logo_url),
    topbar_tagline_en: clean(d.topbar_tagline_en),
    topbar_tagline_hi: clean(d.topbar_tagline_hi),
    header_subtitle_en: clean(d.header_subtitle_en),
    header_subtitle_hi: clean(d.header_subtitle_hi),
    footer_about_en: clean(d.footer_about_en),
    footer_about_hi: clean(d.footer_about_hi),
    footer_note_en: clean(d.footer_note_en),
    footer_note_hi: clean(d.footer_note_hi),
    business_hours_en: clean(d.business_hours_en),
    business_hours_hi: clean(d.business_hours_hi),
    default_og_image: clean(d.default_og_image),
    ...(d.header_menu !== undefined ? { header_menu: d.header_menu as any } : {}),
    ...(d.footer_links !== undefined ? { footer_links: d.footer_links as any } : {}),
    ...(d.confirmed_fields !== undefined ? { confirmed_fields: d.confirmed_fields as any } : {}),
    updatedBy: actor.id,
  };
  try {
    const before = await prismadb.web_SiteSettings.findUnique({ where: { key: "main" } });
    const row = await prismadb.web_SiteSettings.upsert({
      where: { key: "main" },
      create: { key: "main", ...data },
      update: data,
    });
    await writeAuditLog({
      entityType: "web_settings",
      entityId: row.id,
      action: before ? "updated" : "created",
      changes: null,
      userId: actor.id,
    });
    revalidatePath("/[locale]/(site)", "layout");
    revalidatePath("/[locale]/(routes)/admin/website/settings", "page");
    return { data: row };
  } catch (error) {
    console.error("[UPSERT_SITE_SETTINGS]", error);
    return { error: "Failed to save settings" };
  }
}
