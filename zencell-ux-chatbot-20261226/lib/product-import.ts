export const PRODUCT_TEMPLATE_COLUMNS = [
  "sku",
  "name",
  "type",
  "unit_price",
  "currency",
  "category",
  "composition",
  "dosage_form",
  "strength",
  "pack_size",
  "therapeutic_category",
  "mrp",
  "ptr",
  "hsn_code",
  "schedule",
  "shelf_life",
  "tax_rate",
  "unit",
  "short_description",
  "description",
  "show_on_website",
] as const;

export function slugifyProductName(name: string, sku?: string | null): string {
  const base = (name || sku || "product")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  if (base) return base;
  const fallback = (sku || "product")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return fallback || "product";
}

export function makeUniqueSlug(base: string, existingSlugs: Set<string>): string {
  const cleanBase = slugifyProductName(base);
  if (!existingSlugs.has(cleanBase)) {
    existingSlugs.add(cleanBase);
    return cleanBase;
  }
  let i = 2;
  while (existingSlugs.has(`${cleanBase}-${i}`)) {
    i++;
  }
  const unique = `${cleanBase}-${i}`;
  existingSlugs.add(unique);
  return unique;
}

export function parseShowOnWebsite(raw?: string | null): boolean {
  const v = (raw ?? "").trim().toLowerCase();
  return ["yes", "y", "true", "1", "publish", "published", "show"].includes(v);
}
