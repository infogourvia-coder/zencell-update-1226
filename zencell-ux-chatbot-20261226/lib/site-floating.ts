import { buildWhatsAppHref } from "@/lib/site-contact";

export function getContextLabelFromRoute(
  pathname: string,
  categoryParam?: string | null
): string | null {
  const clean = (pathname || "").replace(/^\/(en|hi)(?=\/|$)/, "") || "/";

  if (clean.startsWith("/products/")) {
    const slug = clean.slice("/products/".length).split("/")[0];
    if (slug) {
      return decodeURIComponent(slug)
        .replace(/[-_]+/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());
    }
  }
  if (clean === "/approvals") {
    if (categoryParam?.trim()) {
      const cat = categoryParam.trim().replace(/[-_]+/g, " ");
      return `${cat.charAt(0).toUpperCase() + cat.slice(1)} Approval List`;
    }
    return "Approval List";
  }
  if (clean.startsWith("/pcd-pharma-franchise")) return "PCD Pharma Franchise";
  if (clean.startsWith("/third-party-manufacturing")) return "Third-Party Manufacturing";
  if (clean.startsWith("/export")) return "Export Enquiry";
  if (clean.startsWith("/products")) return "Product Range";
  if (clean.startsWith("/quality-compliance")) return "Quality & Compliance";
  return null;
}

export function buildContextualWaUrl(opts: {
  phone: string;
  brandName: string;
  pathname: string;
  categoryParam?: string | null;
  locale?: "en" | "hi";
}): string {
  const context = getContextLabelFromRoute(opts.pathname, opts.categoryParam);
  const isHi = opts.locale === "hi";
  const text = isHi
    ? context
      ? `नमस्ते ${opts.brandName}, मुझे "${context}" के बारे में जानकारी और कोटेशन चाहिए।`
      : `नमस्ते ${opts.brandName}, मुझे आपके उत्पादों और साझेदारी के बारे में जानकारी चाहिए।`
    : context
      ? `Hello ${opts.brandName}, I would like details and a quote regarding ${context}.`
      : `Hello ${opts.brandName}, I would like details about your pharmaceutical products and partnerships.`;

  return buildWhatsAppHref(opts.phone, text);
}
