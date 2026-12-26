export type QuoteItem = {
  id: string;
  code?: string | null;
  name: string;
  strength?: string | null;
  dosageForm?: string | null;
  categorySlug?: string | null;
};

export type FilterableProduct = {
  id: string;
  code?: string | null;
  name: string;
  generic_name?: string | null;
  composition?: string | null;
  strength?: string | null;
  dosage_form?: string | null;
  category_slug?: string | null;
};

export const QUOTE_LIST_STORAGE_KEY = "zc_quote_list";
const MAX_QUOTE_ITEMS = 50;

/** Safely normalizes persisted quote list items (allowlisted fields only). */
export function normalizeQuoteItems(raw: unknown): QuoteItem[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: QuoteItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const rec = entry as Record<string, unknown>;
    const id = typeof rec.id === "string" ? rec.id.trim() : "";
    const name = typeof rec.name === "string" ? rec.name.trim() : "";
    if (!id || !name || seen.has(id)) continue;
    seen.add(id);
    out.push({
      id,
      name,
      code: typeof rec.code === "string" && rec.code.trim() ? rec.code.trim() : null,
      strength: typeof rec.strength === "string" && rec.strength.trim() ? rec.strength.trim() : null,
      dosageForm:
        typeof rec.dosageForm === "string" && rec.dosageForm.trim() ? rec.dosageForm.trim() : null,
      categorySlug:
        typeof rec.categorySlug === "string" && rec.categorySlug.trim()
          ? rec.categorySlug.trim()
          : null,
    });
    if (out.length >= MAX_QUOTE_ITEMS) break;
  }
  return out;
}

/** Formats selected quote items into a plain editable summary for enquiry/WhatsApp. */
export function formatQuoteListSummary(items: QuoteItem[]): string {
  if (items.length === 0) return "";
  const lines = [`Requesting details & quote for ${items.length} selected product${items.length === 1 ? "" : "s"}:`];
  for (const item of items) {
    const meta = [item.code ? `[${item.code}]` : "", item.strength, item.dosageForm]
      .filter(Boolean)
      .join(" ");
    lines.push(`- ${item.name}${meta ? ` (${meta})` : ""}`);
  }
  return lines.join("\n");
}

/** Returns sorted unique dosage forms from a list of published products. */
export function extractUniqueDosageForms(products: FilterableProduct[]): string[] {
  const set = new Set<string>();
  for (const p of products) {
    const form = (p.dosage_form || "").trim();
    if (form) set.add(form);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

/**
 * Filters published products by search text (name, generic, composition, strength,
 * dosage form, code), category slug, and dosage form.
 */
export function filterPublishedProducts<T extends FilterableProduct>(
  products: T[],
  filters: { q?: string; category?: string; dosageForm?: string }
): T[] {
  const needle = (filters.q || "").trim().toLowerCase();
  const category = (filters.category || "all").trim();
  const dosageForm = (filters.dosageForm || "all").trim().toLowerCase();

  return products.filter((p) => {
    if (category && category !== "all" && p.category_slug !== category) return false;
    if (
      dosageForm &&
      dosageForm !== "all" &&
      (p.dosage_form || "").trim().toLowerCase() !== dosageForm
    ) {
      return false;
    }
    if (!needle) return true;
    const hay = [
      p.name,
      p.generic_name || "",
      p.composition || "",
      p.strength || "",
      p.dosage_form || "",
      p.code || "",
    ]
      .join(" ")
      .toLowerCase();
    return hay.includes(needle);
  });
}
