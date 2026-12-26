import { createHmac, timingSafeEqual } from "crypto";

export function verifyMetaSignature(
  rawBody: string,
  signatureHeader: string | null | undefined,
  appSecret: string | null | undefined
): boolean {
  const sig = (signatureHeader ?? "").trim();
  const secret = (appSecret ?? "").trim();
  if (!sig || !secret || !sig.startsWith("sha256=")) return false;

  const expectedHex = createHmac("sha256", secret).update(rawBody).digest("hex");
  const providedHex = sig.slice("sha256=".length);
  if (expectedHex.length !== providedHex.length) return false;
  return timingSafeEqual(Buffer.from(expectedHex), Buffer.from(providedHex));
}

export function verifySecretKey(
  provided: string | null | undefined,
  expected: string | null | undefined
): boolean {
  const p = (provided ?? "").trim();
  const e = (expected ?? "").trim();
  if (!p || !e) return false;
  const a = Buffer.from(p);
  const b = Buffer.from(e);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function extractGoogleLeadFields(
  userColumnData: Array<{ column_id?: string; column_name?: string; string_value?: string }> | undefined
): {
  name: string;
  email: string | null;
  mobile: string | null;
  company: string | null;
  state: string | null;
} {
  const map = new Map<string, string>();
  for (const col of userColumnData ?? []) {
    const key = (col.column_id || col.column_name || "").trim().toUpperCase();
    const val = (col.string_value || "").trim();
    if (key && val) map.set(key, val);
  }
  const name =
    map.get("FULL_NAME") ||
    [map.get("FIRST_NAME"), map.get("LAST_NAME")].filter(Boolean).join(" ") ||
    "Google Lead";
  return {
    name,
    email: map.get("EMAIL") ?? null,
    mobile: map.get("PHONE_NUMBER") ?? map.get("PHONE") ?? null,
    company: map.get("COMPANY_NAME") ?? map.get("COMPANY") ?? null,
    state: map.get("REGION") ?? map.get("STATE") ?? map.get("CITY") ?? null,
  };
}
