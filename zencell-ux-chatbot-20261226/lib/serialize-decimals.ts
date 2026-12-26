/**
 * Recursively convert Prisma Decimal objects to plain numbers for passing to
 * Client Components across the Server Action / RSC boundary.
 */
function isDecimalLike(val: unknown): val is { toNumber: () => number } {
  return (
    val !== null &&
    val !== undefined &&
    typeof val === "object" &&
    "toNumber" in val &&
    typeof (val as { toNumber?: unknown }).toNumber === "function"
  );
}

export function serializeDecimals<T>(obj: T): T {
  if (obj === null || obj === undefined || typeof obj !== "object") return obj;
  if (obj instanceof Date) return obj;
  if (isDecimalLike(obj)) return obj.toNumber() as unknown as T;
  if (Array.isArray(obj)) {
    return obj.map((item) => serializeDecimals(item)) as unknown as T;
  }
  const result: Record<string, unknown> = {};
  for (const key of Object.keys(obj as Record<string, unknown>)) {
    const val = (obj as Record<string, unknown>)[key];
    result[key] = serializeDecimals(val);
  }
  return result as T;
}

export function serializeDecimalsList<T>(list: T[]): T[] {
  return list.map(serializeDecimals);
}
