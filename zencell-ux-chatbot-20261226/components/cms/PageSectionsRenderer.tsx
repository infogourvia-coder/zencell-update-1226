import "server-only";
import { pickLocalized, pickLocalizedText, type CmsLocale } from "@/lib/cms-locale";
import { PublicEnquiryForm } from "@/app/[locale]/(site)/components/PublicEnquiryForm";

type SectionRow = {
  id?: string;
  type: string;
  enabled?: boolean;
  content?: unknown;
};

type RendererProps = {
  sections: SectionRow[];
  locale: CmsLocale;
  turnstileSiteKey?: string | null;
};

function asText(v: unknown): string {
  return typeof v === "string" ? v : v == null ? "" : String(v);
}
function asArray(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}

export function PageSectionsRenderer({ sections, locale, turnstileSiteKey }: RendererProps) {
  const enabled = sections.filter((s) => s && s.enabled !== false);
  return (
    <div>
      {enabled.map((s, i) => (
        <SectionBlock key={s.id || `${s.type}-${i}`} section={s} locale={locale} turnstileSiteKey={turnstileSiteKey} />
      ))}
    </div>
  );
}

function SectionBlock({ section, locale, turnstileSiteKey }: { section: SectionRow; locale: CmsLocale; turnstileSiteKey?: string | null }) {
  const c = (pickLocalized(section.content ?? {}, locale) || {}) as Record<string, unknown>;
  switch (section.type) {
    case "hero":
      return <HeroSection c={c} />;
    case "rich_text":
      return <RichTextSection c={c} />;
    case "cards":
      return <CardsSection c={c} />;
    case "cta":
      return <CtaSection c={c} />;
    case "faq":
      return <FaqSection c={c} />;
    case "contact_form":
      return <ContactFormSection c={c} turnstileSiteKey={turnstileSiteKey} />;
    default:
      return null;
  }
}

function HeroSection({ c }: { c: Record<string, unknown> }) {
  const eyebrow = asText(c.eyebrow);
  const title = asText(c.title || c.heading);
  const subtitle = asText(c.subtitle || c.subheading || c.body);
  const imageUrl = asText(c.image_url);
  const primaryCtaLabel = asText(c.primaryCtaLabel);
  const primaryCtaHref = asText(c.primaryCtaHref);
  const secondaryCtaLabel = asText(c.secondaryCtaLabel);
  const secondaryCtaHref = asText(c.secondaryCtaHref);
  if (!title && !subtitle && !eyebrow && !imageUrl) return null;
  return (
    <section className="clinical-hero-wash lab-grid-bg border-b border-[#0B1F3A]/8">
      <div className={`section-shell py-16 sm:py-20 lg:py-24 ${imageUrl ? "grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center" : ""}`}>
        <div>
          {eyebrow ? <p className="site-eyebrow">{eyebrow}</p> : null}
          {title ? <h1 className="site-heading mt-4 max-w-4xl text-4xl font-semibold sm:text-5xl lg:text-6xl">{title}</h1> : null}
          {subtitle ? <p className="site-lead mt-6 max-w-2xl text-base sm:text-lg">{subtitle}</p> : null}
          {primaryCtaLabel || secondaryCtaLabel ? (
            <div className="mt-8 flex flex-wrap gap-3">
              {primaryCtaLabel && primaryCtaHref ? (
                <a href={primaryCtaHref} className="site-btn-primary">{primaryCtaLabel}</a>
              ) : null}
              {secondaryCtaLabel && secondaryCtaHref ? (
                <a href={secondaryCtaHref} className="site-btn-secondary">{secondaryCtaLabel}</a>
              ) : null}
            </div>
          ) : null}
        </div>
        {imageUrl ? (
          <div className="glass-card-strong overflow-hidden p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageUrl} alt={title || eyebrow || "ZenCell Healthcare"} className="h-auto max-h-[420px] w-full rounded-[14px] object-cover" />
          </div>
        ) : null}
      </div>
    </section>
  );
}

function RichTextSection({ c }: { c: Record<string, unknown> }) {
  const title = asText(c.title || c.heading);
  const body = asText(c.body || c.content);
  const paras = body.split(/\n{2,}|\r?\n/).map((p) => p.trim()).filter(Boolean);
  if (!title && paras.length === 0) return null;
  return (
    <section className="section-shell section-pad">
      <div className="max-w-3xl">
        {title ? <h2 className="display-heading">{title}</h2> : null}
        <div className={`${title ? "mt-6" : ""} space-y-5`}>
          {paras.map((p, i) => <p key={i} className="text-base leading-8 text-slate-600 whitespace-pre-line">{p}</p>)}
        </div>
      </div>
    </section>
  );
}

function CardsSection({ c }: { c: Record<string, unknown> }) {
  const title = asText(c.title || c.heading);
  const items = asArray(c.items).map((it) => (it && typeof it === "object" ? (it as Record<string, unknown>) : null)).filter(Boolean) as Record<string, unknown>[];
  if (!title && items.length === 0) return null;
  return (
    <section className="section-shell section-pad">
      {title ? <h2 className="display-heading max-w-3xl">{title}</h2> : null}
      <div className={`grid gap-5 md:grid-cols-2 xl:grid-cols-3 ${title ? "mt-10" : ""}`}>
        {items.map((it, i) => {
          const t = asText(it.title);
          const body = asText(it.body || it.description);
          const href = asText(it.href);
          const label = asText(it.label || "Learn more");
          return (
            <div key={i} className="surface-card p-7">
              {t ? <h3 className="font-display text-xl font-semibold text-[#0b2240]">{t}</h3> : null}
              {body ? <p className="mt-3 text-sm leading-7 text-slate-600 whitespace-pre-line">{body}</p> : null}
              {href ? <a href={href} className="mt-5 inline-flex text-sm font-semibold text-orange-600 underline decoration-orange-200 underline-offset-4 hover:text-orange-700">{label}</a> : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function CtaSection({ c }: { c: Record<string, unknown> }) {
  const title = asText(c.title || c.heading);
  const body = asText(c.body || c.subtitle);
  const buttonLabel = asText(c.buttonLabel || c.ctaLabel);
  const buttonHref = asText(c.buttonHref || c.ctaHref);
  if (!title && !body && !buttonLabel) return null;
  return (
    <section className="border-y border-slate-200 bg-slate-50/70">
      <div className="section-shell section-pad">
        <div className="surface-card flex flex-col gap-6 p-8 lg:flex-row lg:items-end lg:justify-between lg:p-10">
          <div className="max-w-3xl">
            {title ? <h2 className="display-heading">{title}</h2> : null}
            {body ? <p className="mt-4 text-base leading-7 text-slate-600 whitespace-pre-line">{body}</p> : null}
          </div>
          {buttonLabel && buttonHref ? <a href={buttonHref} className="btn-primary shrink-0">{buttonLabel}</a> : null}
        </div>
      </div>
    </section>
  );
}

function FaqSection({ c }: { c: Record<string, unknown> }) {
  const title = asText(c.title || c.heading) || "Frequently asked questions";
  const items = asArray(c.items).map((it) => (it && typeof it === "object" ? (it as Record<string, unknown>) : null)).filter(Boolean) as Record<string, unknown>[];
  if (items.length === 0) return null;
  return (
    <section className="section-shell section-pad">
      <h2 className="display-heading max-w-3xl">{title}</h2>
      <div className="mt-8 max-w-3xl space-y-3">
        {items.map((it, i) => {
          const q = asText(it.question || it.q || it.title);
          const a = asText(it.answer || it.a || it.body);
          if (!q && !a) return null;
          return (
            <details key={i} className="group rounded-xl border border-slate-200 bg-white p-5">
              <summary className="cursor-pointer list-none pr-6 text-sm font-semibold text-[#0b2240] [&::-webkit-details-marker]:hidden">{q}</summary>
              {a ? <div className="mt-3 text-sm leading-7 text-slate-600 whitespace-pre-line">{a}</div> : null}
            </details>
          );
        })}
      </div>
    </section>
  );
}

const FORM_FIELDS: Record<string, { type: "PCD_FRANCHISE" | "BRAND_OWNER" | "EXPORT"; fields: any[]; submitLabel: string; title: string; body: string }> = {
  PCD_FRANCHISE: {
    type: "PCD_FRANCHISE",
    title: "PCD franchise enquiry",
    body: "Share your details and our team will respond with relevant partnership information.",
    submitLabel: "Request franchise details",
    fields: [
      { name: "name", label: "Full name", required: true },
      { name: "firm_name", label: "Firm name" },
      { name: "mobile", label: "Mobile", required: true, placeholder: "+91..." },
      { name: "email", label: "Email", type: "email" },
      { name: "state", label: "State", required: true },
      { name: "district", label: "District", required: true },
      { name: "pincode", label: "Pincode" },
      { name: "territory_wanted", label: "Territory wanted" },
      { name: "current_business", label: "Current business" },
      { name: "years_experience", label: "Years of experience" },
      { name: "drug_license_no", label: "Drug license no." },
      { name: "gstin", label: "GSTIN" },
      { name: "message", label: "Message", textarea: true, full: true },
    ],
  },
  BRAND_OWNER: {
    type: "BRAND_OWNER",
    title: "Manufacturing enquiry",
    body: "Share your requirement and our team will respond with next steps.",
    submitLabel: "Send enquiry",
    fields: [
      { name: "name", label: "Full name", required: true },
      { name: "company", label: "Company name" },
      { name: "mobile", label: "Mobile", required: true, placeholder: "+91..." },
      { name: "email", label: "Email", type: "email" },
      { name: "message", label: "Requirement", textarea: true, full: true },
    ],
  },
  EXPORT: {
    type: "EXPORT",
    title: "Export enquiry",
    body: "Share your export requirement and our team will respond.",
    submitLabel: "Send enquiry",
    fields: [
      { name: "name", label: "Full name", required: true },
      { name: "company", label: "Company name" },
      { name: "mobile", label: "Mobile", required: true, placeholder: "+91..." },
      { name: "email", label: "Email", type: "email" },
      { name: "country", label: "Country" },
      { name: "message", label: "Requirement", textarea: true, full: true },
    ],
  },
};

function ContactFormSection({ c, turnstileSiteKey }: { c: Record<string, unknown>; turnstileSiteKey?: string | null }) {
  const formType = asText(c.formType || "PCD_FRANCHISE").toUpperCase();
  const preset = FORM_FIELDS[formType] || FORM_FIELDS.PCD_FRANCHISE;
  const title = asText(c.title) || preset.title;
  const body = asText(c.body) || preset.body;
  return (
    <section className="section-shell section-pad">
      <div className="max-w-2xl surface-card p-6 sm:p-8">
        <p className="eyebrow">Enquiry</p>
        <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-[#0b2240]">{title}</h2>
        {body ? <p className="mt-3 mb-6 text-sm leading-7 text-slate-600">{body}</p> : <div className="mb-6" />}
        <PublicEnquiryForm
          type={preset.type}
          source="WEBSITE"
          submitLabel={preset.submitLabel}
          turnstileSiteKey={turnstileSiteKey}
          fields={preset.fields}
        />
      </div>
    </section>
  );
}

export { pickLocalizedText };
