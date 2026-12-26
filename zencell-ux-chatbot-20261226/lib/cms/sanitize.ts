import sanitizeHtml from "sanitize-html";

const ALLOWED_TAGS = [
  "p",
  "br",
  "h2",
  "h3",
  "h4",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "ul",
  "ol",
  "li",
  "blockquote",
  "a",
  "hr",
  "code",
  "pre",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "img",
];

const URL_KEYS = /(href|url|src|link)$/i;
const RICH_TEXT_KEYS = /(body|html|content|description|answer)/i;

/**
 * Allows only relative paths (`/foo`), http(s), mailto, and tel links.
 * Blocks `javascript:`, `vbscript:`, `data:`, and other dangerous schemes.
 */
export function sanitizeCmsUrl(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  if (trimmed.startsWith("#")) return trimmed;
  try {
    const parsed = new URL(trimmed);
    const protocol = parsed.protocol.toLowerCase();
    if (
      protocol === "https:" ||
      protocol === "http:" ||
      protocol === "mailto:" ||
      protocol === "tel:"
    ) {
      return trimmed;
    }
    return "";
  } catch {
    return "";
  }
}

/**
 * Sanitizes CMS rich text HTML using `sanitize-html`.
 * Strips scripts, iframes, inline event handlers, and unsafe URL schemes.
 */
export function sanitizeCmsHtml(dirty: string | null | undefined): string {
  if (!dirty) return "";
  return sanitizeHtml(dirty, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {
      a: ["href", "title", "target", "rel"],
      img: ["src", "alt", "title", "width", "height"],
      th: ["colspan", "rowspan"],
      td: ["colspan", "rowspan"],
    },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    allowedSchemesByTag: {
      img: ["http", "https"],
    },
    allowProtocolRelative: false,
    transformTags: {
      a: (tagName, attribs) => {
        const safeHref = sanitizeCmsUrl(attribs.href);
        const target = attribs.target === "_blank" ? "_blank" : undefined;
        return {
          tagName,
          attribs: {
            ...(safeHref ? { href: safeHref } : {}),
            ...(attribs.title ? { title: attribs.title } : {}),
            ...(target ? { target, rel: "noopener noreferrer" } : {}),
          },
        };
      },
      img: (tagName, attribs) => {
        const safeSrc = sanitizeCmsUrl(attribs.src);
        return {
          tagName,
          attribs: {
            ...(safeSrc ? { src: safeSrc } : {}),
            ...(attribs.alt ? { alt: attribs.alt } : {}),
            ...(attribs.title ? { title: attribs.title } : {}),
          },
        };
      },
    },
  });
}

/**
 * Recursively sanitizes CMS section JSON objects:
 * - URL-like keys (`href`, `*_url`, `src`, `link`) pass through `sanitizeCmsUrl`.
 * - Text/HTML keys (`body`, `html`, `content`, `description`, `answer`) pass through `sanitizeCmsHtml`.
 */
export function sanitizeSectionContent(value: unknown, keyName?: string): unknown {
  if (typeof value === "string") {
    if (keyName && URL_KEYS.test(keyName)) return sanitizeCmsUrl(value);
    if (keyName && RICH_TEXT_KEYS.test(keyName)) return sanitizeCmsHtml(value);
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeSectionContent(item));
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = sanitizeSectionContent(v, k);
    }
    return out;
  }
  return value;
}

export function looksLikeHtml(value: string): boolean {
  return /<\/?[a-z][\s\S]*>/i.test(value);
}
