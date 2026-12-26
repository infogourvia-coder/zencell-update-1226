"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  CheckCircle2,
  ClipboardList,
  Headphones,
  MessageCircle,
  Phone,
  X,
} from "lucide-react";
import { TrackedLink } from "@/components/site/TrackedLink";
import { buildEnquiryAttributionPayload, captureAttribution } from "@/lib/attribution";
import { trackEvent } from "@/lib/track-event";
import { buildTelHref, buildWhatsAppHref } from "@/lib/site-contact";
import { getTawkConfig, loadAndOpenTawk } from "@/lib/tawk";
import {
  CHAT_DRUG_LICENCE_OPTIONS,
  CHAT_ORDER_STEPS,
  CHAT_ORDER_TYPE_LABELS,
  EMPTY_CHAT_ORDER_DRAFT,
  buildChatOrderSummary,
  mapChatOrderToEnquiryType,
  validateChatOrderDraft,
  type ChatOrderDraft,
  type ChatOrderType,
} from "@/lib/chat-order-bot";

type ViewMode = "home" | "order" | "summary" | "submitted" | "ai" | "live";

const TURNSTILE_SCRIPT_ID = "zc-turnstile-script";

function ensureTurnstileScript() {
  if (typeof window === "undefined") return;
  if (document.getElementById(TURNSTILE_SCRIPT_ID) || (window as any).turnstile) return;
  const s = document.createElement("script");
  s.id = TURNSTILE_SCRIPT_ID;
  s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
  s.async = true;
  s.defer = true;
  document.head.appendChild(s);
}

function makeIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `chat-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export function ChatHubPanel({
  open,
  onOpenChange,
  phone,
  whatsapp,
  defaultProduct,
  turnstileSiteKey,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  phone: string;
  whatsapp: string;
  defaultProduct?: string;
  turnstileSiteKey?: string | null;
}) {
  const [view, setView] = useState<ViewMode>("home");
  const [stepIdx, setStepIdx] = useState(0);
  const [draft, setDraft] = useState<ChatOrderDraft>(() => ({
    ...EMPTY_CHAT_ORDER_DRAFT,
    product: defaultProduct || "",
  }));
  const [summaryText, setSummaryText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refId, setRefId] = useState<string | null>(null);
  const [trackingUrl, setTrackingUrl] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [aiInput, setAiInput] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiFallback, setAiFallback] = useState(false);
  const [tawkLoading, setTawkLoading] = useState(false);
  const [tawkFailed, setTawkFailed] = useState(false);
  const tawkConfig = useMemo(() => getTawkConfig(), []);
  const [aiMessages, setAiMessages] = useState<Array<{ role: "user" | "assistant"; text: string }>>([
    {
      role: "assistant",
      text: "Namaste! I am an AI assistant answering from published ZenCell Healthcare info (Hindi, Hinglish, or English). Please do not share phone numbers, emails, or personal details.",
    },
  ]);
  const turnstileRef = useRef<HTMLDivElement | null>(null);
  const turnstileWidgetId = useRef<string | null>(null);
  const idempotencyRef = useRef<string>(makeIdempotencyKey());

  const resolvedTurnstileKey =
    (turnstileSiteKey || process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "").trim() || null;

  useEffect(() => {
    captureAttribution();
  }, []);

  // Mount Cloudflare Turnstile widget when entering the summary step
  useEffect(() => {
    if (!open || view !== "summary" || !resolvedTurnstileKey || !turnstileRef.current) return;
    ensureTurnstileScript();
    let cancelled = false;
    const mount = () => {
      const ts = (window as any).turnstile;
      if (cancelled || !turnstileRef.current || !ts || turnstileWidgetId.current) return;
      turnstileWidgetId.current = ts.render(turnstileRef.current, {
        sitekey: resolvedTurnstileKey,
        callback: (token: string) => setTurnstileToken(token),
        "expired-callback": () => setTurnstileToken(null),
        "error-callback": () => setTurnstileToken(null),
      });
    };
    const timer = window.setInterval(() => {
      if ((window as any).turnstile) {
        mount();
        window.clearInterval(timer);
      }
    }, 100);
    mount();
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      const ts = (window as any).turnstile;
      if (turnstileWidgetId.current && ts) {
        try {
          ts.remove(turnstileWidgetId.current);
        } catch {
          /* noop */
        }
        turnstileWidgetId.current = null;
      }
    };
  }, [open, view, resolvedTurnstileKey]);

  const currentStep = CHAT_ORDER_STEPS[stepIdx];
  const liveSummary = useMemo(() => buildChatOrderSummary(draft), [draft]);
  const waHref = buildWhatsAppHref(
    whatsapp,
    `Hello Zencell Healthcare,\n\n${summaryText || liveSummary}`
  );
  const telHref = buildTelHref(phone);

  const resetOrder = () => {
    setDraft({ ...EMPTY_CHAT_ORDER_DRAFT, product: defaultProduct || "" });
    setStepIdx(0);
    setError(null);
    setRefId(null);
    setTrackingUrl(null);
    setSummaryText("");
    setTurnstileToken(null);
    idempotencyRef.current = makeIdempotencyKey();
  };

  const goNext = () => {
    setError(null);
    if (currentStep === "orderType" && !draft.orderType) {
      setError("Please pick one option to continue.");
      return;
    }
    if (currentStep === "name" && !draft.name.trim()) {
      setError("Please enter your name.");
      return;
    }
    if (currentStep === "phone" && draft.phone.replace(/\D/g, "").length < 8) {
      setError("Please enter a valid phone number.");
      return;
    }
    if (currentStep === "consent" && !draft.consent) {
      setError("Please tick the consent box to proceed.");
      return;
    }

    if (stepIdx < CHAT_ORDER_STEPS.length - 1) {
      setStepIdx((i) => i + 1);
    } else {
      setSummaryText(buildChatOrderSummary(draft));
      setView("summary");
    }
  };

  const goBack = () => {
    setError(null);
    if (view === "summary") {
      setView("order");
      setStepIdx(CHAT_ORDER_STEPS.length - 1);
      return;
    }
    if (view === "order" && stepIdx > 0) {
      setStepIdx((i) => i - 1);
      return;
    }
    setView("home");
  };

  const handleSubmit = async () => {
    setError(null);
    const valid = validateChatOrderDraft(draft);
    if (!valid.ok) {
      setError(valid.error || "Please check your details.");
      return;
    }
    if (resolvedTurnstileKey && !turnstileToken) {
      setError("Please complete the human verification check.");
      return;
    }

    setSubmitting(true);
    try {
      const attr = buildEnquiryAttributionPayload("WEBSITE");
      const enquiryType = mapChatOrderToEnquiryType(draft.orderType);
      const idempotencyKey = idempotencyRef.current;

      const payload: Record<string, unknown> = {
        type: enquiryType,
        locale: "en",
        ...attr,
        source: attr.source || "WEBSITE",
        idempotency_key: idempotencyKey,
        name: draft.name.trim(),
        mobile: draft.phone.trim(),
        company: draft.firm.trim() || undefined,
        firm_name: draft.firm.trim() || undefined,
        district: draft.city.trim() || undefined,
        products_interest: draft.product.trim() || undefined,
        quantity: draft.quantity.trim() || undefined,
        message: (summaryText || liveSummary).trim(),
        website_url: "",
      };
      if (turnstileToken) payload.turnstile_token = turnstileToken;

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
        throw new Error(data?.error || "Could not submit your request. Please try WhatsApp.");
      }

      // Show reference ID ONLY if the backend actually returned one
      setRefId(typeof data.refId === "string" && data.refId.trim() ? data.refId.trim() : null);
      setTrackingUrl(
        typeof data.trackingUrl === "string" && data.trackingUrl.startsWith("/")
          ? data.trackingUrl
          : null
      );
      trackEvent("form_submit", { enquiry_type: enquiryType, source: "chat_hub" });
      setView("submitted");
    } catch (err: any) {
      const ts = (window as any).turnstile;
      if (resolvedTurnstileKey && ts && turnstileWidgetId.current) {
        try {
          ts.reset(turnstileWidgetId.current);
        } catch {
          /* noop */
        }
      }
      setTurnstileToken(null);
      setError(err?.message || "Submission failed. Please try WhatsApp.");
    } finally {
      setSubmitting(false);
    }
  };

  // Sends ONLY the single question text to /api/public/chat — NEVER order form data.
  const handleAskAi = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = aiInput.trim();
    if (!q || aiLoading) return;
    setAiInput("");
    setAiFallback(false);
    setAiMessages((prev) => [...prev, { role: "user", text: q }]);
    setAiLoading(true);
    try {
      const res = await fetch("/api/public/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: q }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok || !data?.reply) {
        setAiFallback(true);
        setAiMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            text:
              data?.error ||
              "I could not answer right now. Please talk to our team or message us on WhatsApp.",
          },
        ]);
        return;
      }
      setAiMessages((prev) => [...prev, { role: "assistant", text: String(data.reply) }]);
    } catch {
      setAiFallback(true);
      setAiMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: "Could not reach the AI assistant right now. Please use live chat or WhatsApp.",
        },
      ]);
    } finally {
      setAiLoading(false);
    }
  };

  const handleStartLiveChat = async () => {
    setTawkFailed(false);
    if (!tawkConfig) {
      setTawkFailed(true);
      return;
    }
    setTawkLoading(true);
    const ok = await loadAndOpenTawk(tawkConfig);
    setTawkLoading(false);
    if (ok) {
      onOpenChange(false);
    } else {
      setTawkFailed(true);
    }
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[#0B1F3A]/45 backdrop-blur-[2px]" />
        <DialogPrimitive.Content
          className="site-theme fixed inset-x-0 bottom-0 z-50 flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-3xl bg-[#F5F9FA] shadow-2xl focus:outline-none sm:inset-x-auto sm:bottom-6 sm:right-6 sm:max-h-[min(680px,85vh)] sm:w-[400px] sm:rounded-2xl"
          style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#0B1F3A]/10 bg-[#0B1F3A] px-5 py-4 text-white">
            <div className="flex items-center gap-2.5">
              {view !== "home" ? (
                <button
                  type="button"
                  onClick={goBack}
                  aria-label="Back"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
              <div>
                <DialogPrimitive.Title className="text-base font-semibold leading-tight text-white">
                  ZenCell Healthcare
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="text-xs text-slate-300">
                  Trade buyers only — no sales to patients
                </DialogPrimitive.Description>
              </div>
            </div>
            <DialogPrimitive.Close
              aria-label="Close chat panel"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </DialogPrimitive.Close>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-5">
            {view === "home" ? (
              <div className="space-y-3">
                <p className="text-sm leading-6 text-[#42546b]">
                  How can we help your business today? Choose an option below:
                </p>

                <button
                  type="button"
                  onClick={() => {
                    resetOrder();
                    setView("order");
                  }}
                  className="flex min-h-[76px] w-full items-center gap-3.5 rounded-2xl border border-[#12919E]/25 bg-white p-4 text-left shadow-sm transition-colors hover:border-[#0D727D] hover:bg-[#eef6f8]"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#C94D12]/10 text-[#C94D12]">
                    <ClipboardList className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-[#0B1F3A]">
                      Order / Enquiry
                    </span>
                    <span className="block text-xs text-[#42546b]">
                      Step-by-step guided form (not AI) → CRM
                    </span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#0D727D]" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => setView("ai")}
                  className="flex min-h-[76px] w-full items-center gap-3.5 rounded-2xl border border-[#0B1F3A]/12 bg-white p-4 text-left shadow-sm transition-colors hover:border-[#0D727D] hover:bg-[#eef6f8]"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0D727D]/10 text-[#0D727D]">
                    <Bot className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-[#0B1F3A]">
                      Ask a question
                    </span>
                    <span className="block text-xs text-[#42546b]">
                      Quick product &amp; process Q&amp;A (AI assistant)
                    </span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#0D727D]" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => setView("live")}
                  className="flex min-h-[76px] w-full items-center gap-3.5 rounded-2xl border border-[#0B1F3A]/12 bg-white p-4 text-left shadow-sm transition-colors hover:border-[#0D727D] hover:bg-[#eef6f8]"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#3B7FC4]/12 text-[#3B7FC4]">
                    <Headphones className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-[#0B1F3A]">
                      Talk to our team
                    </span>
                    <span className="block text-xs text-[#42546b]">
                      Live chat, WhatsApp or direct phone call
                    </span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#0D727D]" aria-hidden="true" />
                </button>

                <div className="pt-2">
                  <TrackedLink
                    href={waHref}
                    target="_blank"
                    rel="noreferrer"
                    eventName="whatsapp_click"
                    eventParams={{ location: "chat_hub_home" }}
                    className="site-btn-teal w-full"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    Chat on WhatsApp
                  </TrackedLink>
                </div>
              </div>
            ) : null}

            {view === "order" ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs font-semibold text-[#0D727D]">
                  <span>Order / Enquiry</span>
                  <span>
                    Question {stepIdx + 1} of {CHAT_ORDER_STEPS.length}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0B1F3A]/10">
                  <div
                    className="h-full rounded-full bg-[#0D727D] transition-all duration-200"
                    style={{ width: `${((stepIdx + 1) / CHAT_ORDER_STEPS.length) * 100}%` }}
                  />
                </div>

                {currentStep === "orderType" ? (
                  <div className="space-y-2.5">
                    <p className="text-base font-semibold text-[#0B1F3A]">
                      What type of request is this?
                    </p>
                    {(Object.keys(CHAT_ORDER_TYPE_LABELS) as ChatOrderType[]).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setDraft((p) => ({ ...p, orderType: key }));
                          setError(null);
                          setStepIdx(1);
                        }}
                        className={`flex min-h-[48px] w-full items-center justify-between rounded-xl border px-4 text-left text-sm font-medium transition-colors ${
                          draft.orderType === key
                            ? "border-[#0D727D] bg-[#eef6f8] text-[#0B1F3A]"
                            : "border-[#0B1F3A]/15 bg-white text-[#0B1F3A] hover:border-[#12919E]"
                        }`}
                      >
                        <span>{CHAT_ORDER_TYPE_LABELS[key]}</span>
                        <ArrowRight className="h-4 w-4 text-[#0D727D]" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                ) : null}

                {currentStep === "product" ? (
                  <div className="space-y-2.5">
                    <label htmlFor="chat-product" className="block text-base font-semibold text-[#0B1F3A]">
                      Which product(s) are you interested in?
                    </label>
                    <input
                      id="chat-product"
                      type="text"
                      value={draft.product}
                      onChange={(e) => setDraft((p) => ({ ...p, product: e.target.value }))}
                      placeholder="e.g. Paracetamol Tablets, Medicated Soap..."
                      className="h-12 w-full rounded-xl border border-[#0B1F3A]/18 bg-white px-4 text-base text-[#0B1F3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#12919E]"
                    />
                  </div>
                ) : null}

                {currentStep === "quantity" ? (
                  <div className="space-y-2.5">
                    <label htmlFor="chat-qty" className="block text-base font-semibold text-[#0B1F3A]">
                      Approximate quantity?
                    </label>
                    <input
                      id="chat-qty"
                      type="text"
                      value={draft.quantity}
                      onChange={(e) => setDraft((p) => ({ ...p, quantity: e.target.value }))}
                      placeholder="e.g. 5,000 strips / 1,000 bottles"
                      className="h-12 w-full rounded-xl border border-[#0B1F3A]/18 bg-white px-4 text-base text-[#0B1F3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#12919E]"
                    />
                  </div>
                ) : null}

                {currentStep === "name" ? (
                  <div className="space-y-2.5">
                    <label htmlFor="chat-name" className="block text-base font-semibold text-[#0B1F3A]">
                      Your full name <span className="text-[#C94D12]">*</span>
                    </label>
                    <input
                      id="chat-name"
                      type="text"
                      value={draft.name}
                      onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
                      placeholder="Enter your name"
                      className="h-12 w-full rounded-xl border border-[#0B1F3A]/18 bg-white px-4 text-base text-[#0B1F3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#12919E]"
                    />
                  </div>
                ) : null}

                {currentStep === "firm" ? (
                  <div className="space-y-2.5">
                    <label htmlFor="chat-firm" className="block text-base font-semibold text-[#0B1F3A]">
                      Firm / company name
                    </label>
                    <input
                      id="chat-firm"
                      type="text"
                      value={draft.firm}
                      onChange={(e) => setDraft((p) => ({ ...p, firm: e.target.value }))}
                      placeholder="Your firm or brand name"
                      className="h-12 w-full rounded-xl border border-[#0B1F3A]/18 bg-white px-4 text-base text-[#0B1F3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#12919E]"
                    />
                  </div>
                ) : null}

                {currentStep === "phone" ? (
                  <div className="space-y-2.5">
                    <label htmlFor="chat-phone" className="block text-base font-semibold text-[#0B1F3A]">
                      Phone / WhatsApp number <span className="text-[#C94D12]">*</span>
                    </label>
                    <input
                      id="chat-phone"
                      type="tel"
                      value={draft.phone}
                      onChange={(e) => setDraft((p) => ({ ...p, phone: e.target.value }))}
                      placeholder="+91..."
                      className="h-12 w-full rounded-xl border border-[#0B1F3A]/18 bg-white px-4 text-base text-[#0B1F3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#12919E]"
                    />
                  </div>
                ) : null}

                {currentStep === "city" ? (
                  <div className="space-y-2.5">
                    <label htmlFor="chat-city" className="block text-base font-semibold text-[#0B1F3A]">
                      City / State
                    </label>
                    <input
                      id="chat-city"
                      type="text"
                      value={draft.city}
                      onChange={(e) => setDraft((p) => ({ ...p, city: e.target.value }))}
                      placeholder="e.g. Roorkee, Uttarakhand"
                      className="h-12 w-full rounded-xl border border-[#0B1F3A]/18 bg-white px-4 text-base text-[#0B1F3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#12919E]"
                    />
                  </div>
                ) : null}

                {currentStep === "drugLicence" ? (
                  <div className="space-y-2.5">
                    <p className="text-base font-semibold text-[#0B1F3A]">Drug licence status?</p>
                    {CHAT_DRUG_LICENCE_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          setDraft((p) => ({ ...p, drugLicence: opt }));
                          setError(null);
                          setStepIdx(stepIdx + 1);
                        }}
                        className={`flex min-h-[48px] w-full items-center justify-between rounded-xl border px-4 text-left text-sm font-medium transition-colors ${
                          draft.drugLicence === opt
                            ? "border-[#0D727D] bg-[#eef6f8] text-[#0B1F3A]"
                            : "border-[#0B1F3A]/15 bg-white text-[#0B1F3A] hover:border-[#12919E]"
                        }`}
                      >
                        <span>{opt}</span>
                      </button>
                    ))}
                  </div>
                ) : null}

                {currentStep === "consent" ? (
                  <div className="space-y-3 rounded-xl border border-[#0B1F3A]/12 bg-white p-4">
                    <p className="text-base font-semibold text-[#0B1F3A]">Consent to contact</p>
                    <label className="flex cursor-pointer items-start gap-3 text-sm leading-6 text-[#0B1F3A]">
                      <input
                        type="checkbox"
                        checked={draft.consent}
                        onChange={(e) => {
                          setDraft((p) => ({ ...p, consent: e.target.checked }));
                          setError(null);
                        }}
                        className="mt-1 h-5 w-5 shrink-0 rounded border-slate-300"
                      />
                      <span>
                        I agree to be contacted by ZenCell Healthcare regarding this trade enquiry.{" "}
                        <strong>Trade buyers only — no sales to patients.</strong>
                      </span>
                    </label>
                    <p className="text-xs text-[#42546b]">
                      Note: Any order request is confirmed only by our team after review.
                    </p>
                  </div>
                ) : null}

                {error ? (
                  <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {error}
                  </p>
                ) : null}

                {currentStep !== "orderType" ? (
                  <div className="flex items-center justify-between gap-2 pt-2">
                    <button type="button" onClick={goBack} className="site-btn-secondary !px-4">
                      Back
                    </button>
                    <button type="button" onClick={goNext} className="site-btn-primary !px-5">
                      {stepIdx === CHAT_ORDER_STEPS.length - 1 ? "Review summary" : "Next"}
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}

            {view === "summary" ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold text-[#0B1F3A]">Review &amp; edit summary</h3>
                  <button
                    type="button"
                    onClick={() => {
                      setStepIdx(0);
                      setView("order");
                    }}
                    className="text-xs font-semibold text-[#0D727D] underline"
                  >
                    Edit answers
                  </button>
                </div>

                <div className="space-y-1.5 rounded-xl border border-[#0B1F3A]/10 bg-white p-3.5 text-sm text-[#0B1F3A]">
                  <p>
                    <span className="font-semibold">Name:</span> {draft.name}
                  </p>
                  <p>
                    <span className="font-semibold">Phone:</span> {draft.phone}
                  </p>
                </div>

                <label className="block space-y-1.5 text-sm">
                  <span className="font-semibold text-[#0B1F3A]">Editable enquiry summary</span>
                  <textarea
                    rows={6}
                    value={summaryText}
                    onChange={(e) => setSummaryText(e.target.value)}
                    className="w-full rounded-xl border border-[#0B1F3A]/18 bg-white p-3 text-sm leading-6 text-[#0B1F3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#12919E]"
                  />
                </label>

                {resolvedTurnstileKey ? <div ref={turnstileRef} className="min-h-[65px]" /> : null}

                {error ? (
                  <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {error}
                  </p>
                ) : null}

                <p className="text-xs leading-5 text-[#42546b]">
                  Trade buyers only — no sales to patients. An order is confirmed only by our team.
                </p>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSubmit}
                  className="site-btn-primary w-full"
                >
                  {submitting ? "Submitting..." : "Submit to our team"}
                </button>
                <TrackedLink
                  href={waHref}
                  target="_blank"
                  rel="noreferrer"
                  eventName="whatsapp_click"
                  eventParams={{ location: "chat_hub_summary" }}
                  className="site-btn-teal w-full"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  Send on WhatsApp
                </TrackedLink>
              </div>
            ) : null}

            {view === "submitted" ? (
              <div className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-700" aria-hidden="true" />
                <h3 className="text-lg font-semibold text-emerald-950">
                  Enquiry received
                </h3>
                {refId ? (
                  <div className="rounded-lg border border-emerald-200 bg-white px-4 py-2.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
                      Reference ID
                    </p>
                    <p className="font-mono text-base font-bold text-emerald-950">{refId}</p>
                  </div>
                ) : null}
                <p className="text-xs leading-5 text-emerald-900">
                  Trade buyers only — no sales to patients. An order is confirmed only by our team.
                </p>
                {trackingUrl ? (
                  <a
                    href={trackingUrl}
                    className="inline-block text-xs font-semibold text-emerald-900 underline"
                  >
                    Track enquiry status
                  </a>
                ) : null}
                <TrackedLink
                  href={waHref}
                  target="_blank"
                  rel="noreferrer"
                  eventName="whatsapp_click"
                  eventParams={{ location: "chat_hub_submitted", ref_id: refId || undefined }}
                  className="site-btn-teal w-full"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  Follow up on WhatsApp
                </TrackedLink>
              </div>
            ) : null}

            {view === "ai" ? (
              <div className="flex h-full flex-col gap-3">
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-4 text-amber-950">
                  <strong>AI Assistant:</strong> Answers only from published info. No medical or dosage advice. Do not enter personal details.
                </div>

                <div className="max-h-[300px] flex-1 space-y-2.5 overflow-y-auto pr-1">
                  {aiMessages.map((m, idx) => (
                    <div
                      key={idx}
                      className={`rounded-2xl px-3.5 py-2.5 text-sm leading-6 ${
                        m.role === "user"
                          ? "ml-8 bg-[#0B1F3A] text-white"
                          : "mr-6 border border-[#0B1F3A]/10 bg-white text-[#0B1F3A]"
                      }`}
                    >
                      {m.text}
                    </div>
                  ))}
                  {aiLoading ? (
                    <div className="mr-6 rounded-2xl border border-[#0B1F3A]/10 bg-white px-3.5 py-2.5 text-xs text-[#42546b]">
                      Thinking...
                    </div>
                  ) : null}
                </div>

                <form onSubmit={handleAskAi} className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={aiInput}
                    onChange={(e) => setAiInput(e.target.value)}
                    placeholder="Ask in Hindi, Hinglish or English..."
                    aria-label="Ask a question"
                    maxLength={500}
                    className="h-11 flex-1 rounded-full border border-[#0B1F3A]/18 bg-white px-4 text-sm text-[#0B1F3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#12919E]"
                  />
                  <button
                    type="submit"
                    disabled={aiLoading || !aiInput.trim()}
                    className="inline-flex h-11 shrink-0 items-center justify-center rounded-full bg-[#0D727D] px-4 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    Send
                  </button>
                </form>

                {aiFallback ? (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setView("live")}
                      className="site-btn-secondary !px-3 !text-xs"
                    >
                      Talk to our team
                    </button>
                    <TrackedLink
                      href={waHref}
                      target="_blank"
                      rel="noreferrer"
                      eventName="whatsapp_click"
                      eventParams={{ location: "chat_hub_ai_fallback" }}
                      className="site-btn-teal !px-3 !text-xs"
                    >
                      <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      WhatsApp
                    </TrackedLink>
                  </div>
                ) : (
                  <div className="flex items-center justify-between pt-1 text-xs">
                    <button
                      type="button"
                      onClick={() => setView("live")}
                      className="font-semibold text-[#0D727D] hover:underline"
                    >
                      Talk to our team
                    </button>
                    <TrackedLink
                      href={waHref}
                      target="_blank"
                      rel="noreferrer"
                      eventName="whatsapp_click"
                      eventParams={{ location: "chat_hub_ai" }}
                      className="font-semibold text-[#0D727D] hover:underline"
                    >
                      WhatsApp
                    </TrackedLink>
                  </div>
                )}
              </div>
            ) : null}

            {view === "live" ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-[#0B1F3A]/10 bg-white p-4 text-sm leading-6 text-[#42546b]">
                  <p className="font-semibold text-[#0B1F3A]">Talk to our team</p>
                  <p className="mt-1">
                    {tawkConfig && !tawkFailed
                      ? "Start a live chat with our team, or reach us directly on WhatsApp or phone."
                      : tawkFailed
                        ? "Live chat could not be loaded right now. Please message us on WhatsApp or call directly."
                        : "Live chat is currently offline. Reach our team directly on WhatsApp or phone."}
                  </p>
                </div>

                {tawkConfig && !tawkFailed ? (
                  <button
                    type="button"
                    disabled={tawkLoading}
                    onClick={handleStartLiveChat}
                    className="site-btn-primary w-full"
                  >
                    <Headphones className="h-4 w-4" aria-hidden="true" />
                    {tawkLoading ? "Connecting live chat..." : "Start live chat"}
                  </button>
                ) : null}

                <TrackedLink
                  href={waHref}
                  target="_blank"
                  rel="noreferrer"
                  eventName="whatsapp_click"
                  eventParams={{ location: "chat_hub_live" }}
                  className="site-btn-teal w-full"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  Chat on WhatsApp
                </TrackedLink>
                <TrackedLink
                  href={telHref}
                  eventName="call_click"
                  eventParams={{ location: "chat_hub_live" }}
                  className="site-btn-secondary w-full"
                >
                  <Phone className="h-4 w-4" aria-hidden="true" />
                  Call {phone}
                </TrackedLink>
              </div>
            ) : null}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
