export type Attribution = {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;
  gclid?: string;
  fbclid?: string;
  landing_page?: string;
  referrer?: string;
  source?: string;
  captured_at?: string;
};

export const ATTR_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "gclid",
  "fbclid",
  "landing_page",
  "referrer",
] as const;

const STORAGE_KEY = "zc_attr";
const COOKIE_KEY = "zc_attr";
const MAX_AGE_DAYS = 90;

function safeWindow() {
  return typeof window !== "undefined" ? window : null;
}

function readCookie(name: string): string | null {
  const w = safeWindow();
  if (!w) return null;
  const m = w.document.cookie.match(new RegExp("(?:^|; )" + name.replace(/([.$?*|{}()\[\]\\\/\+^])/g, "\\$1") + "=([^;]*)"));
  return m ? decodeURIComponent(m[1]) : null;
}

function writeCookie(name: string, value: string) {
  const w = safeWindow();
  if (!w) return;
  const maxAge = MAX_AGE_DAYS * 24 * 60 * 60;
  const secure = w.location.protocol === "https:" ? "; Secure" : "";
  w.document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
}

function clean(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.trim();
  return s ? s.slice(0, 500) : undefined;
}

function pickDefined(obj: Record<string, unknown>): Attribution {
  const out: Attribution = {};
  for (const k of ATTR_KEYS) {
    const v = clean(obj[k]);
    if (v) (out as any)[k] = v;
  }
  return out;
}

export function readAttributionFromUrl(url?: string): Attribution {
  const w = safeWindow();
  const raw = url ?? (w ? w.location.href : "");
  if (!raw) return {};
  try {
    const u = new URL(raw, w?.location.origin || "https://example.com");
    const p = u.searchParams;
    const out: Attribution = {};
    for (const k of ATTR_KEYS) {
      if (k === "landing_page" || k === "referrer") continue;
      const v = clean(p.get(k));
      if (v) (out as any)[k] = v;
    }
    // landing page = current path+query (no origin) when on a real page
    if (w) {
      out.landing_page = (w.location.pathname + w.location.search).slice(0, 1000);
      if (w.document.referrer) out.referrer = w.document.referrer.slice(0, 1000);
    }
    return out;
  } catch {
    return {};
  }
}

function isPaidClick(attr: Attribution): boolean {
  if (attr.gclid || attr.fbclid) return true;
  const src = (attr.utm_source || "").toLowerCase();
  const medium = (attr.utm_medium || "").toLowerCase();
  const paidMedium = medium === "cpc" || medium === "ppc" || medium === "paid" || medium === "paid_social";
  if (paidMedium && src) return true;
  if (src.includes("google") && paidMedium) return true;
  if ((src.includes("facebook") || src.includes("meta") || src.includes("instagram")) && (paidMedium || medium === "social")) return true;
  return false;
}

export function deriveSource(attr: Attribution, explicitSource?: string): string {
  const explicit = clean(explicitSource);
  const derivedPaid = isPaidClick(attr);
  if (explicit) {
    // Keep explicit source unless a paid click is detected and explicit is just a generic landing/website marker.
    if (derivedPaid && (explicit === "LANDING_PAGE" || explicit === "WEBSITE")) {
      // fall through to derived
    } else {
      return explicit;
    }
  }
  if (attr.gclid) return "GOOGLE_ADS";
  if (attr.fbclid) return "META_ADS";
  const src = (attr.utm_source || "").toLowerCase();
  const medium = (attr.utm_medium || "").toLowerCase();
  if (src.includes("google") && (medium === "cpc" || medium === "ppc" || medium === "paid")) return "GOOGLE_ADS";
  if ((src.includes("facebook") || src.includes("meta") || src.includes("instagram")) && (medium === "cpc" || medium === "ppc" || medium === "paid" || medium === "social" || medium === "paid_social")) return "META_ADS";
  if (src.includes("google") || medium === "organic") return "ORGANIC";
  if (src) return "OTHER";
  return explicit || "WEBSITE";
}

type StoredAttr = { first?: Attribution; latest?: Attribution };

function readStored(): StoredAttr {
  const w = safeWindow();
  if (!w) return {};
  try {
    const raw = w.localStorage.getItem(STORAGE_KEY) || readCookie(COOKIE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    return parsed as StoredAttr;
  } catch {
    return {};
  }
}

function writeStored(val: StoredAttr) {
  const w = safeWindow();
  if (!w) return;
  try {
    const raw = JSON.stringify(val);
    w.localStorage.setItem(STORAGE_KEY, raw);
    writeCookie(COOKIE_KEY, raw);
  } catch {
    /* ignore */
  }
}

export function captureAttribution(): Attribution {
  const current = readAttributionFromUrl();
  const stored = readStored();
  const now = new Date().toISOString();
  const hasCurrent = Object.keys(pickDefined(current as any)).length > 0;
  const first = stored.first || (hasCurrent ? { ...pickDefined(current as any), captured_at: now } : undefined);
  // Always refresh latest landing/referrer context; keep latest campaign/click ids when present.
  const latestBase = hasCurrent ? { ...(stored.latest || {}), ...pickDefined(current as any), captured_at: now } : stored.latest;
  if (current.landing_page) (latestBase as any).landing_page = current.landing_page;
  if (current.referrer) (latestBase as any).referrer = current.referrer;
  const latest = latestBase as Attribution | undefined;
  if (first || latest) writeStored({ first, latest });
  return mergeAttribution(first, latest, current);
}

export function getStoredAttribution(): Attribution {
  const stored = readStored();
  return mergeAttribution(stored.first, stored.latest, typeof window !== "undefined" ? readAttributionFromUrl() : {});
}

function mergeAttribution(first?: Attribution, latest?: Attribution, current?: Attribution): Attribution {
  // latest touch wins for utm/click ids, first touch preserved as fallback; landing/referrer prefer current page.
  const merged: Attribution = { ...(first || {}), ...(latest || {}), ...(pickDefined((current || {}) as any)) };
  // preserve first touch markers in storage but keep current page context in payload
  if (current?.landing_page) merged.landing_page = current.landing_page;
  else if (latest?.landing_page) merged.landing_page = latest.landing_page;
  else if (first?.landing_page) merged.landing_page = first.landing_page;
  if (current?.referrer) merged.referrer = current.referrer;
  else if (latest?.referrer) merged.referrer = latest.referrer;
  else if (first?.referrer) merged.referrer = first.referrer;
  return merged;
}

export function buildEnquiryAttributionPayload(explicitSource?: string) {
  const attr = typeof window !== "undefined" ? captureAttribution() : {};
  const source = deriveSource(attr, explicitSource);
  const out: Record<string, string> = {};
  for (const k of ATTR_KEYS) {
    const v = clean((attr as any)[k]);
    if (v) out[k] = v;
  }
  out.source = source;
  return out;
}
