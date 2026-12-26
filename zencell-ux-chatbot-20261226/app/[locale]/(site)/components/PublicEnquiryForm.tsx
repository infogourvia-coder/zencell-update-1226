"use client";
import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { buildEnquiryAttributionPayload, captureAttribution } from "@/lib/attribution";
import { trackEvent } from "@/lib/track-event";

export type FieldDef = {
  name: string;
  label: string;
  type?: string;
  required?: boolean;
  placeholder?: string;
  options?: string[];
  textarea?: boolean;
  full?: boolean;
  booleanSelect?: boolean;
  optional?: boolean;
};

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: Record<string, unknown>) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
  }
}

const TURNSTILE_SCRIPT_ID = "zc-turnstile-script";

function ensureTurnstileScript() {
  if (typeof window === "undefined") return;
  if (document.getElementById(TURNSTILE_SCRIPT_ID) || window.turnstile) return;
  const s = document.createElement("script");
  s.id = TURNSTILE_SCRIPT_ID;
  s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
  s.async = true;
  s.defer = true;
  document.head.appendChild(s);
}

export type ProductOption = {
  label: string;
  value: string;
};

const OTHER_PRODUCT_VALUE = "__OTHER__";

function makeIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `enq-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export function PublicEnquiryForm({
  type,
  fields,
  submitLabel = "Submit enquiry",
  source = "WEBSITE",
  compact = false,
  defaultValues,
  defaultProduct,
  turnstileSiteKey,
  productOptions,
}: {
  type: "PCD_FRANCHISE" | "BRAND_OWNER" | "EXPORT";
  fields: FieldDef[];
  submitLabel?: string;
  source?: string;
  compact?: boolean;
  defaultValues?: Record<string, string | boolean | null | undefined>;
  defaultProduct?: string;
  turnstileSiteKey?: string | null;
  productOptions?: ProductOption[];
}) {
  const formUid = useId();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [ok, setOk] = useState<{ refId: string; trackingUrl: string } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [customProductMode, setCustomProductMode] = useState(() => {
    if (!defaultProduct || !productOptions?.length) return false;
    return !productOptions.some((o) => o.value === defaultProduct);
  });
  const [form, setForm] = useState<Record<string, any>>(() => {
    const base = { ...(defaultValues || {}) };
    if (defaultProduct && !base.products_interest && !base.product_name) base.products_interest = defaultProduct;
    return base;
  });
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const turnstileRef = useRef<HTMLDivElement | null>(null);
  const turnstileWidgetId = useRef<string | null>(null);
  const submittingRef = useRef(false);
  const idempotencyKeyRef = useRef<string>(makeIdempotencyKey());
  const resolvedTurnstileSiteKey =
    (turnstileSiteKey || process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "").trim() || null;

  useEffect(() => {
    captureAttribution();
  }, []);

  useEffect(() => {
    if (!resolvedTurnstileSiteKey || !turnstileRef.current) return;
    ensureTurnstileScript();
    let cancelled = false;
    const mount = () => {
      if (cancelled || !turnstileRef.current || !window.turnstile || turnstileWidgetId.current) return;
      turnstileWidgetId.current = window.turnstile.render(turnstileRef.current, {
        sitekey: resolvedTurnstileSiteKey,
        callback: (token: string) => setTurnstileToken(token),
        "expired-callback": () => setTurnstileToken(null),
        "error-callback": () => setTurnstileToken(null),
      });
    };
    const t = window.setInterval(() => {
      if (window.turnstile) {
        mount();
        window.clearInterval(t);
      }
    }, 100);
    mount();
    return () => {
      cancelled = true;
      window.clearInterval(t);
      if (turnstileWidgetId.current && window.turnstile) {
        try { window.turnstile.remove(turnstileWidgetId.current); } catch { /* noop */ }
        turnstileWidgetId.current = null;
      }
    };
  }, [resolvedTurnstileSiteKey]);

  const set = (k: string, v: any) => {
    setForm((p) => ({ ...p, [k]: v }));
    if (fieldErrors[k]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[k];
        return next;
      });
    }
    if (formError) setFormError(null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;
    setFormError(null);
    setFieldErrors({});
    if (resolvedTurnstileSiteKey && !turnstileToken) {
      const msg = "Please complete verification";
      setFormError(msg);
      toast.error(msg);
      return;
    }
    submittingRef.current = true;
    setLoading(true);
    try {
      const attr = buildEnquiryAttributionPayload(source);
      const explicit = (source || "").trim();
      const resolvedSource = explicit || attr.source || "WEBSITE";
      const idempotencyKey = idempotencyKeyRef.current;
      const payload: Record<string, any> = {
        type,
        locale: "en",
        ...attr,
        source: resolvedSource,
        idempotency_key: idempotencyKey,
        ...form,
        website_url: form.website_url || "",
      };
      if (turnstileToken) payload.turnstile_token = turnstileToken;
      if (defaultProduct && !payload.products_interest) payload.products_interest = defaultProduct;
      for (const f of fields) {
        if (f.booleanSelect) {
          const v = payload[f.name];
          if (v === "true") payload[f.name] = true;
          else if (v === "false") payload[f.name] = false;
          else if (v === "" || v === undefined) payload[f.name] = null;
        }
      }
      const res = await fetch("/api/public/enquiries", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        if (data?.fieldErrors && typeof data.fieldErrors === "object") {
          setFieldErrors(data.fieldErrors);
        }
        throw new Error(data?.error || "Submission failed. Please check your details and try again.");
      }
      setOk({ refId: data.refId, trackingUrl: data.trackingUrl });
      trackEvent("form_submit", { enquiry_type: type, source: resolvedSource, ref_id: data.refId });
      toast.success("Enquiry submitted");
      const qp = new URLSearchParams();
      if (data.refId) qp.set("ref", String(data.refId));
      if (data.trackingUrl && String(data.trackingUrl).startsWith("/")) {
        qp.set("track", String(data.trackingUrl));
      }
      router.push(`/thank-you?${qp.toString()}`);
    } catch (err: any) {
      if (resolvedTurnstileSiteKey && window.turnstile && turnstileWidgetId.current) {
        try { window.turnstile.reset(turnstileWidgetId.current); } catch { /* noop */ }
      }
      setTurnstileToken(null);
      const msg = err.message || "Failed to submit";
      setFormError(msg);
      toast.error(msg);
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  if (ok) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-6">
        <p className="eyebrow !text-emerald-700">Enquiry received</p>
        <h3 className="mt-2 font-display text-2xl font-semibold text-emerald-950">Thank you for reaching out.</h3>
        <p className="mt-3 text-sm leading-6 text-emerald-900">Reference ID: <span className="font-mono font-semibold">{ok.refId}</span></p>
        <p className="mt-2 text-sm leading-6 text-emerald-800">Our team will review your requirement and respond through the contact details you provided.</p>
        <a className="mt-4 inline-flex items-center text-sm font-semibold text-emerald-900 underline decoration-emerald-300 underline-offset-4" href={ok.trackingUrl}>Track enquiry status</a>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <input tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" name="website_url" value={form.website_url || ""} onChange={(e) => set("website_url", e.target.value)} />
      {formError ? (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {formError}
        </div>
      ) : null}
      <div className={`grid gap-4 ${compact ? "sm:grid-cols-2" : "md:grid-cols-2"}`}>
        {fields.filter((f) => !f.optional).map((f) => {
          const err = fieldErrors[f.name]?.[0];
          const fieldId = `${formUid}-${f.name}`;
          const isPublishedProductSelect =
            f.name === "products_interest" && Boolean(productOptions && productOptions.length > 0);
          return (
          <div key={f.name} className={f.full || f.textarea ? "md:col-span-2" : ""}>
            <Label htmlFor={fieldId} className="text-sm font-medium text-slate-700">{f.label}{f.required ? <span className="text-orange-600"> *</span> : ""}</Label>
            {isPublishedProductSelect ? (
              <div className="space-y-2">
                <select
                  id={fieldId}
                  required={f.required && !customProductMode}
                  aria-invalid={Boolean(err)}
                  value={customProductMode ? OTHER_PRODUCT_VALUE : (form[f.name] || "")}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === OTHER_PRODUCT_VALUE) {
                      setCustomProductMode(true);
                      set(f.name, "");
                    } else {
                      setCustomProductMode(false);
                      set(f.name, val);
                    }
                  }}
                  className={`mt-1.5 flex h-11 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${err ? "border-red-500" : ""}`}
                >
                  <option value="">Select a product</option>
                  {(productOptions || []).map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                  <option value={OTHER_PRODUCT_VALUE}>Other (specify)</option>
                </select>
                {customProductMode ? (
                  <Input
                    required={f.required}
                    aria-label={`${f.label} (custom)`}
                    placeholder={f.placeholder || "Enter product name(s)"}
                    value={form[f.name] || ""}
                    onChange={(e) => set(f.name, e.target.value)}
                    className={`h-11 border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus-visible:ring-orange-500 ${err ? "border-red-500" : ""}`}
                  />
                ) : null}
              </div>
            ) : f.textarea ? (
              <Textarea id={fieldId} required={f.required} aria-invalid={Boolean(err)} placeholder={f.placeholder} value={form[f.name] || ""} onChange={(e) => set(f.name, e.target.value)} className={`mt-1.5 border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus-visible:ring-orange-500 ${err ? "border-red-500" : ""}`} rows={4} />
            ) : f.booleanSelect ? (
              <select id={fieldId} required={f.required} aria-invalid={Boolean(err)} value={form[f.name] === true ? "true" : form[f.name] === false ? "false" : (form[f.name] ?? "")} onChange={(e) => set(f.name, e.target.value)} className={`mt-1.5 flex h-11 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${err ? "border-red-500" : ""}`}>
                <option value="">Select</option>
                <option value="true">Yes</option>
                <option value="false">No</option>
              </select>
            ) : f.options ? (
              <select id={fieldId} required={f.required} aria-invalid={Boolean(err)} value={form[f.name] || ""} onChange={(e) => set(f.name, e.target.value)} className={`mt-1.5 flex h-11 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${err ? "border-red-500" : ""}`}>
                <option value="">Select</option>
                {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            ) : (
              <Input id={fieldId} required={f.required} aria-invalid={Boolean(err)} type={f.type || "text"} placeholder={f.placeholder} value={form[f.name] || ""} onChange={(e) => set(f.name, e.target.value)} className={`mt-1.5 h-11 border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus-visible:ring-orange-500 ${err ? "border-red-500" : ""}`} />
            )}
            {err ? <p className="mt-1 text-xs text-red-600">{err}</p> : null}
          </div>
          );
        })}
      </div>
      {fields.some((f) => f.optional) ? (
        <details className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
          <summary className="cursor-pointer text-sm font-medium text-slate-700 hover:text-primary">
            Optional business details (company, email, product, quantity)
          </summary>
          <div className={`mt-4 grid gap-4 ${compact ? "sm:grid-cols-2" : "md:grid-cols-2"}`}>
            {fields.filter((f) => f.optional).map((f) => {
              const err = fieldErrors[f.name]?.[0];
              const fieldId = `${formUid}-${f.name}`;
              const isPublishedProductSelect =
                f.name === "products_interest" && Boolean(productOptions && productOptions.length > 0);
              return (
              <div key={f.name} className={f.full || f.textarea ? "md:col-span-2" : ""}>
                <Label htmlFor={fieldId} className="text-sm font-medium text-slate-700">{f.label}</Label>
                {isPublishedProductSelect ? (
                  <div className="space-y-2">
                    <select
                      id={fieldId}
                      aria-invalid={Boolean(err)}
                      value={customProductMode ? OTHER_PRODUCT_VALUE : (form[f.name] || "")}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === OTHER_PRODUCT_VALUE) {
                          setCustomProductMode(true);
                          set(f.name, "");
                        } else {
                          setCustomProductMode(false);
                          set(f.name, val);
                        }
                      }}
                      className={`mt-1.5 flex h-11 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${err ? "border-red-500" : ""}`}
                    >
                      <option value="">Select a product</option>
                      {(productOptions || []).map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                      <option value={OTHER_PRODUCT_VALUE}>Other (specify)</option>
                    </select>
                    {customProductMode ? (
                      <Input
                        aria-label={`${f.label} (custom)`}
                        placeholder={f.placeholder || "Enter product name(s)"}
                        value={form[f.name] || ""}
                        onChange={(e) => set(f.name, e.target.value)}
                        className={`h-11 border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus-visible:ring-orange-500 ${err ? "border-red-500" : ""}`}
                      />
                    ) : null}
                  </div>
                ) : f.textarea ? (
                  <Textarea id={fieldId} aria-invalid={Boolean(err)} placeholder={f.placeholder} value={form[f.name] || ""} onChange={(e) => set(f.name, e.target.value)} className={`mt-1.5 border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus-visible:ring-orange-500 ${err ? "border-red-500" : ""}`} rows={3} />
                ) : f.booleanSelect ? (
                  <select id={fieldId} aria-invalid={Boolean(err)} value={form[f.name] === true ? "true" : form[f.name] === false ? "false" : (form[f.name] ?? "")} onChange={(e) => set(f.name, e.target.value)} className={`mt-1.5 flex h-11 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${err ? "border-red-500" : ""}`}>
                    <option value="">Select</option>
                    <option value="true">Yes</option>
                    <option value="false">No</option>
                  </select>
                ) : f.options ? (
                  <select id={fieldId} aria-invalid={Boolean(err)} value={form[f.name] || ""} onChange={(e) => set(f.name, e.target.value)} className={`mt-1.5 flex h-11 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${err ? "border-red-500" : ""}`}>
                    <option value="">Select</option>
                    {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                ) : (
                  <Input id={fieldId} aria-invalid={Boolean(err)} type={f.type || "text"} placeholder={f.placeholder} value={form[f.name] || ""} onChange={(e) => set(f.name, e.target.value)} className={`mt-1.5 h-11 border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus-visible:ring-orange-500 ${err ? "border-red-500" : ""}`} />
                )}
                {err ? <p className="mt-1 text-xs text-red-600">{err}</p> : null}
              </div>
              );
            })}
          </div>
        </details>
      ) : null}
      {resolvedTurnstileSiteKey ? <div ref={turnstileRef} className="min-h-[65px]" /> : null}
      <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-sm text-xs leading-5 text-slate-500">By submitting, you agree to be contacted by ZenCell Healthcare regarding this enquiry. Business enquiries only.</p>
        <Button type="submit" disabled={loading} className="h-11 bg-orange-500 px-6 text-white hover:bg-orange-600 sm:min-w-[180px]">{loading ? "Submitting..." : submitLabel}</Button>
      </div>
    </form>
  );
}
