export type GalleryPhoto = {
  url: string;
  alt: string;
  hidden?: boolean;
};

export type CertificateStatus = "certified" | "applied";

export type CertificateItem = {
  id: string;
  title: string;
  number?: string;
  issuer?: string;
  validity?: string;
  /** "applied" must be used for WHO — WHO can never be shown as certified. */
  status: CertificateStatus;
  fileUrl?: string;
  /** Optional certification body original mark supplied by owner (unmodified). */
  markUrl?: string;
  published: boolean;
};

export type ConfirmedFields = {
  address?: boolean;
  drug_license_no?: boolean;
  gstin?: boolean;
  fssai_no?: boolean;
  email?: boolean;
  gallery?: GalleryPhoto[];
  certificates?: CertificateItem[];
};

export type NormalizedConfirmedFields = {
  address: boolean;
  drug_license_no: boolean;
  gstin: boolean;
  fssai_no: boolean;
  email: boolean;
  gallery: GalleryPhoto[];
  certificates: CertificateItem[];
};

export type SiteSettingsLike = {
  brand_name?: string | null;
  address?: string | null;
  drug_license_no?: string | null;
  gstin?: string | null;
  fssai_no?: string | null;
  email?: string | null;
  gtm_id?: string | null;
  ga4_id?: string | null;
  google_ads_id?: string | null;
  meta_pixel_id?: string | null;
  confirmed_fields?: unknown;
} | null | undefined;

export type PublicConfirmedCompanyDetails = {
  brandName: string;
  address: string | null;
  drugLicenseNo: string | null;
  gstin: string | null;
  fssaiNo: string | null;
  email: string | null;
  gallery: GalleryPhoto[];
  certificates: CertificateItem[];
};

export const SUGGESTED_PLANT_ADDRESS =
  "Khasra No. 51, Nasrullapur Khelpur, Bhagwanpur, Roorkee, Haridwar, Uttarakhand 247661";
export const SUGGESTED_DRUG_LICENCES =
  "Form-25 (3/UA/2025), Form-28 (3/UA/SC/P-2025)";

function isSafeMediaUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  try {
    const u = new URL(trimmed);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Safety guard: WHO entries may ONLY ever display with status "applied".
 */
export function enforceCertificateRules(item: CertificateItem): CertificateItem {
  const isWho = /\bwho\b/i.test(item.title) || /\bwho\b/i.test(item.issuer || "");
  return {
    ...item,
    status: isWho ? "applied" : item.status === "applied" ? "applied" : "certified",
  };
}

/**
 * Normalizes `web_SiteSettings.confirmed_fields`.
 * IMPORTANT: Never defaults any confirmation or certificate publish flag to true.
 */
export function normalizeConfirmedFields(raw: unknown): NormalizedConfirmedFields {
  const obj =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};

  const gallery: GalleryPhoto[] = [];
  if (Array.isArray(obj.gallery)) {
    for (const item of obj.gallery) {
      if (!item || typeof item !== "object") continue;
      const rec = item as Record<string, unknown>;
      const url = typeof rec.url === "string" ? rec.url.trim() : "";
      const alt = typeof rec.alt === "string" ? rec.alt.trim() : "";
      if (isSafeMediaUrl(url)) {
        gallery.push({
          url,
          alt: alt || "Zencell Healthcare facility",
          ...(rec.hidden === true ? { hidden: true } : {}),
        });
      }
    }
  }

  const certificates: CertificateItem[] = [];
  if (Array.isArray(obj.certificates)) {
    for (let i = 0; i < obj.certificates.length; i++) {
      const item = obj.certificates[i];
      if (!item || typeof item !== "object") continue;
      const rec = item as Record<string, unknown>;
      const title = typeof rec.title === "string" ? rec.title.trim() : "";
      if (!title) continue;
      const id =
        typeof rec.id === "string" && rec.id.trim() ? rec.id.trim() : `cert-${i + 1}`;
      const number = typeof rec.number === "string" ? rec.number.trim() : "";
      const issuer = typeof rec.issuer === "string" ? rec.issuer.trim() : "";
      const validity = typeof rec.validity === "string" ? rec.validity.trim() : "";
      const fileUrl = typeof rec.fileUrl === "string" ? rec.fileUrl.trim() : "";
      const markUrl = typeof rec.markUrl === "string" ? rec.markUrl.trim() : "";
      const status: CertificateStatus = rec.status === "applied" ? "applied" : "certified";

      certificates.push(
        enforceCertificateRules({
          id,
          title,
          number: number || undefined,
          issuer: issuer || undefined,
          validity: validity || undefined,
          status,
          fileUrl: isSafeMediaUrl(fileUrl) ? fileUrl : undefined,
          markUrl: isSafeMediaUrl(markUrl) ? markUrl : undefined,
          published: rec.published === true,
        })
      );
    }
  }

  return {
    address: obj.address === true,
    drug_license_no: obj.drug_license_no === true,
    gstin: obj.gstin === true,
    fssai_no: obj.fssai_no === true,
    email: obj.email === true,
    gallery,
    certificates,
  };
}

function cleanValue(v?: string | null): string | null {
  const s = (v ?? "").trim();
  return s ? s : null;
}

/**
 * Returns only company details that are both non-empty AND explicitly confirmed
 * in CMS `confirmed_fields`. Hidden gallery photos and unpublished certificates
 * are strictly excluded from public output.
 */
export function getPublicConfirmedCompanyDetails(
  settings: SiteSettingsLike
): PublicConfirmedCompanyDetails {
  const confirmed = normalizeConfirmedFields(settings?.confirmed_fields);
  const address = confirmed.address ? cleanValue(settings?.address) : null;
  const drugLicenseNo = confirmed.drug_license_no ? cleanValue(settings?.drug_license_no) : null;
  const gstin = confirmed.gstin ? cleanValue(settings?.gstin) : null;
  const fssaiNo = confirmed.fssai_no ? cleanValue(settings?.fssai_no) : null;
  const email = confirmed.email ? cleanValue(settings?.email) : null;

  return {
    brandName: cleanValue(settings?.brand_name) || "Zencell Healthcare",
    address,
    drugLicenseNo,
    gstin,
    fssaiNo,
    email,
    gallery: confirmed.gallery.filter((p) => p.hidden !== true),
    certificates: confirmed.certificates.filter((c) => c.published === true),
  };
}

/**
 * Resolves analytics tracking IDs preferring environment variables first,
 * then falling back to CMS site settings.
 */
export function resolveTrackingIds(
  settings: SiteSettingsLike,
  env: Record<string, string | undefined> = process.env
) {
  return {
    gtmId: cleanValue(env.NEXT_PUBLIC_GTM_ID) || cleanValue(settings?.gtm_id),
    ga4Id: cleanValue(env.NEXT_PUBLIC_GA4_ID) || cleanValue(settings?.ga4_id),
    googleAdsId: cleanValue(env.NEXT_PUBLIC_GOOGLE_ADS_ID) || cleanValue(settings?.google_ads_id),
    metaPixelId: cleanValue(env.NEXT_PUBLIC_META_PIXEL_ID) || cleanValue(settings?.meta_pixel_id),
  };
}
