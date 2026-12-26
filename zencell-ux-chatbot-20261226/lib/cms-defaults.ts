export type CmsMenuItem = {
  label_en: string;
  label_hi?: string;
  href: string;
};

export const DEFAULT_HEADER_MENU: CmsMenuItem[] = [
  { href: "/", label_en: "Home", label_hi: "होम" },
  { href: "/approvals", label_en: "Approvals", label_hi: "अनुमोदन सूची" },
  { href: "/products", label_en: "Products", label_hi: "उत्पाद" },
  { href: "/pcd-pharma-franchise", label_en: "PCD Franchise", label_hi: "PCD फ्रैंचाइज़ी" },
  { href: "/third-party-manufacturing", label_en: "Third-Party Manufacturing", label_hi: "थर्ड-पार्टी मैन्युफैक्चरिंग" },
  { href: "/export", label_en: "Export", label_hi: "निर्यात" },
  { href: "/about", label_en: "About", label_hi: "हमारे बारे में" },
  { href: "/quality-compliance", label_en: "Quality & Compliance", label_hi: "गुणवत्ता और अनुपालन" },
  { href: "/contact", label_en: "Contact", label_hi: "संपर्क" },
];

export const DEFAULT_FOOTER_LEGAL_LINKS: CmsMenuItem[] = [
  { href: "/privacy-policy", label_en: "Privacy Policy", label_hi: "गोपनीयता नीति" },
  { href: "/terms", label_en: "Terms", label_hi: "नियम और शर्तें" },
  { href: "/disclaimer", label_en: "Disclaimer", label_hi: "अस्वीकरण" },
];

export function normalizeMenuItems(raw: unknown, fallback: CmsMenuItem[]): CmsMenuItem[] {
  if (!Array.isArray(raw) || raw.length === 0) return fallback;
  const parsed = raw
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const o = item as Record<string, unknown>;
      const href = typeof o.href === "string" ? o.href.trim() : "";
      const label_en = typeof o.label_en === "string" ? o.label_en.trim() : typeof o.label === "string" ? o.label.trim() : "";
      const label_hi = typeof o.label_hi === "string" ? o.label_hi.trim() : "";
      if (!href || !label_en) return null;
      return { href, label_en, label_hi: label_hi || undefined } as CmsMenuItem;
    })
    .filter(Boolean) as CmsMenuItem[];
  return parsed.length > 0 ? parsed : fallback;
}

export type CmsSeedPage = {
  slug: string;
  title_en: string;
  title_hi: string;
  seo_title_en: string;
  seo_desc_en: string;
  sections: Array<{
    type: "hero" | "rich_text" | "cards" | "cta" | "faq" | "contact_form";
    order: number;
    enabled: boolean;
    content: Record<string, unknown>;
  }>;
};

export const INITIAL_CMS_SEED_PAGES: CmsSeedPage[] = [
  {
    slug: "home",
    title_en: "Home",
    title_hi: "होम",
    seo_title_en: "ZenCell Healthcare | Pharmaceutical Partnerships",
    seo_desc_en: "ZenCell Healthcare supports distributors, franchise partners, and healthcare businesses across PCD, third-party manufacturing, and export.",
    sections: [
      {
        type: "hero",
        order: 0,
        enabled: true,
        content: {
          eyebrow: "ZenCell Healthcare",
          title: "Pharmaceutical partnerships built on quality, clarity, and trust.",
          subtitle: "ZenCell Healthcare supports distributors, franchise partners, and healthcare businesses with a dependable product range and professional enquiry handling across PCD, third-party manufacturing, and export.",
          primaryCtaLabel: "Request Partnership Details",
          primaryCtaHref: "/contact",
          secondaryCtaLabel: "Explore Products",
          secondaryCtaHref: "/products",
        },
      },
      {
        type: "cards",
        order: 1,
        enabled: true,
        content: {
          title: "Choose the partnership model that fits your market.",
          items: [
            { title: "PCD Pharma Franchise", body: "Territory-based franchise discussions with product, communication, and market support aligned to your business goals.", href: "/pcd-pharma-franchise", label: "Explore franchise model" },
            { title: "Third-Party Manufacturing", body: "Contract manufacturing discussions for healthcare brands seeking reliable processes, clear coordination, and quality-focused execution.", href: "/third-party-manufacturing", label: "Discuss manufacturing" },
            { title: "Export Enquiries", body: "Structured export communication for international buyers with documentation-aware handling and product enquiry support.", href: "/export", label: "View export support" },
          ],
        },
      },
      {
        type: "contact_form",
        order: 2,
        enabled: true,
        content: {
          formType: "PCD_FRANCHISE",
          title: "Quick enquiry",
          body: "Share your requirement and our team will get back to you.",
        },
      },
    ],
  },
  {
    slug: "about",
    title_en: "About Us",
    title_hi: "हमारे बारे में",
    seo_title_en: "About | ZenCell Healthcare",
    seo_desc_en: "Learn about ZenCell Healthcare and our approach to quality-focused pharmaceutical partnerships.",
    sections: [
      {
        type: "hero",
        order: 0,
        enabled: true,
        content: {
          eyebrow: "About ZenCell",
          title: "A healthcare partner focused on quality, clarity, and trust.",
          subtitle: "ZenCell Healthcare works with distributors, franchise partners, and business buyers across PCD pharma franchise, third-party manufacturing, and export segments.",
        },
      },
      {
        type: "rich_text",
        order: 1,
        enabled: true,
        content: {
          title: "Built for long-term partnerships.",
          body: "We aim to support healthcare businesses with dependable communication and product information they can evaluate professionally. Every enquiry is handled with attention to the market context, business requirement, and applicable documentation needs.",
        },
      },
    ],
  },
  {
    slug: "quality-compliance",
    title_en: "Quality & Compliance",
    title_hi: "गुणवत्ता और अनुपालन",
    seo_title_en: "Quality & Compliance | ZenCell Healthcare",
    seo_desc_en: "ZenCell Healthcare quality and compliance approach for pharmaceutical partnerships.",
    sections: [
      {
        type: "hero",
        order: 0,
        enabled: true,
        content: {
          eyebrow: "Quality & Compliance",
          title: "Responsible operations. Clear communication.",
          subtitle: "ZenCell Healthcare is committed to quality-focused operations and responsible business practices.",
        },
      },
      {
        type: "cards",
        order: 1,
        enabled: true,
        content: {
          title: "Our Quality Principles",
          items: [
            { title: "Quality-first operations", body: "We prioritize product quality, proper handling, and clear documentation in our business processes." },
            { title: "Compliance-aware communication", body: "Product and business information is shared for professional enquiry and partner evaluation." },
            { title: "Documentation support", body: "We support partners with relevant business documentation based on product and market requirements." },
          ],
        },
      },
    ],
  },
  {
    slug: "privacy-policy",
    title_en: "Privacy Policy",
    title_hi: "गोपनीयता नीति",
    seo_title_en: "Privacy Policy | ZenCell Healthcare",
    seo_desc_en: "How ZenCell Healthcare handles information submitted through this website.",
    sections: [
      {
        type: "rich_text",
        order: 0,
        enabled: true,
        content: {
          title: "Privacy Policy",
          body: "ZenCell Healthcare collects information you submit through enquiry forms, including name, contact details, company details, and business requirements, to respond to your enquiry and manage business communication.\n\nWe may use contact details to follow up by phone, WhatsApp, email, or other appropriate channels related to your enquiry. We do not sell personal information.\n\nFor privacy requests, contact info@zencellhealthcare.com.",
        },
      },
    ],
  },
  {
    slug: "terms",
    title_en: "Terms",
    title_hi: "नियम और शर्तें",
    seo_title_en: "Terms | ZenCell Healthcare",
    seo_desc_en: "Terms governing use of this website and business enquiry communication.",
    sections: [
      {
        type: "rich_text",
        order: 0,
        enabled: true,
        content: {
          title: "Terms",
          body: "This website is provided for business information and enquiry purposes. Product availability, pricing, franchise availability, manufacturing feasibility, and export terms are subject to confirmation, documentation, and applicable laws.\n\nSubmitting an enquiry does not create a binding agreement. Any business relationship is subject to written confirmation and required approvals.",
        },
      },
    ],
  },
  {
    slug: "disclaimer",
    title_en: "Disclaimer",
    title_hi: "अस्वीकरण",
    seo_title_en: "Disclaimer | ZenCell Healthcare",
    seo_desc_en: "Important information about website content and product communication.",
    sections: [
      {
        type: "rich_text",
        order: 0,
        enabled: true,
        content: {
          title: "Disclaimer",
          body: "Information on this website is intended for general business and product enquiry purposes. It is not medical advice, diagnosis, or treatment guidance.\n\nProduct images, compositions, packaging, and availability shown or discussed may vary and are subject to regulatory requirements and business confirmation.",
        },
      },
    ],
  },
];
