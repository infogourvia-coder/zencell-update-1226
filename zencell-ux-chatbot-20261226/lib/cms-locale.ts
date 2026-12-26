export type CmsLocale = "en" | "hi";

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/**
 * Pick localized content from a CMS content value.
 * Supports:
 * - nested locale objects: { en: {...}, hi: {...} }
 * - flat suffixed fields: { title: "x", title_hi: "y" }
 * - plain strings
 */
export function pickLocalized<T = unknown>(value: T, locale: CmsLocale): T {
  if (value == null) return value;
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map((v) => pickLocalized(v, locale)) as unknown as T;
  if (!isRecord(value)) return value;

  // Nested locale object shape: { en: {...}, hi: {...} }
  const en = (value as Record<string, unknown>).en;
  const hi = (value as Record<string, unknown>).hi;
  const hasNestedLocale = isRecord(en) || isRecord(hi);
  if (hasNestedLocale) {
    const base = isRecord(en) ? en : {};
    const override = locale === "hi" && isRecord(hi) ? hi : {};
    return { ...pickLocalizedObject(base, locale), ...pickLocalizedObject(override, locale) } as unknown as T;
  }

  return pickLocalizedObject(value as Record<string, unknown>, locale) as unknown as T;
}

function pickLocalizedObject(obj: Record<string, unknown>, locale: CmsLocale): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, raw] of Object.entries(obj)) {
    // Skip explicit *_hi keys in output; they are resolved onto base keys.
    if (key.endsWith("_hi")) continue;
    if (locale === "hi") {
      const hiKey = `${key}_hi`;
      const hiVal = obj[hiKey];
      if (typeof hiVal === "string" && hiVal.trim()) {
        out[key] = hiVal;
        continue;
      }
      if (hiVal != null && typeof hiVal !== "string") {
        out[key] = pickLocalized(hiVal, locale);
        continue;
      }
    }
    out[key] = pickLocalized(raw, locale);
  }
  // also carry through non-string hi-only fields that had no base key
  if (locale === "hi") {
    for (const [key, raw] of Object.entries(obj)) {
      if (!key.endsWith("_hi")) continue;
      const base = key.slice(0, -3);
      if (base in out) continue;
      out[base] = pickLocalized(raw, locale);
    }
  }
  return out;
}

export function pickLocalizedText(
  en: string | null | undefined,
  hi: string | null | undefined,
  locale: CmsLocale
): string {
  if (locale === "hi" && typeof hi === "string" && hi.trim()) return hi;
  return (en ?? "").toString();
}
