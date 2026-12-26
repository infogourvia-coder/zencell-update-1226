import { FileDown, MessageCircle } from "lucide-react";
import { TrackedLink } from "@/components/site/TrackedLink";
import {
  DEFAULT_PUBLIC_PHONE_DISPLAY,
  SITE_URL,
  buildWhatsAppHref,
} from "@/lib/site-contact";

export function CategoryPdfCta({
  categorySlug,
  categoryName,
  whatsappNumber,
}: {
  categorySlug?: string;
  categoryName?: string;
  whatsappNumber?: string | null;
}) {
  const pdfPath = categorySlug
    ? `/api/public/catalogue-pdf?category=${encodeURIComponent(categorySlug)}`
    : "/api/public/catalogue-pdf";
  const absolutePdfUrl = `${SITE_URL}${pdfPath}`;
  const label = categoryName ? `${categoryName} product list` : "full published product list";
  const waText = `Hello Zencell Healthcare, please share the ${label} on WhatsApp. PDF link: ${absolutePdfUrl}`;
  const waHref = buildWhatsAppHref(whatsappNumber || DEFAULT_PUBLIC_PHONE_DISPLAY, waText);

  return (
    <div className="flex flex-wrap gap-3">
      <TrackedLink
        href={waHref}
        target="_blank"
        rel="noreferrer"
        eventName="whatsapp_click"
        eventParams={{ location: "category_pdf_cta", category: categorySlug || "all" }}
        className="site-btn-teal"
      >
        <MessageCircle className="h-4 w-4" aria-hidden="true" />
        Get product list on WhatsApp
      </TrackedLink>
      <TrackedLink
        href={pdfPath}
        target="_blank"
        rel="noreferrer"
        eventName="catalogue_download"
        eventParams={{ location: "category_pdf_cta", category: categorySlug || "all" }}
        className="site-btn-secondary"
      >
        <FileDown className="h-4 w-4" aria-hidden="true" />
        Download PDF
      </TrackedLink>
    </div>
  );
}
