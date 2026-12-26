"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight, Building2, Check, MessageCircle, Network } from "lucide-react";
import { PublicEnquiryForm } from "@/app/[locale]/(site)/components/PublicEnquiryForm";
import { TrackedLink } from "@/components/site/TrackedLink";
import {
  BRAND_READY_OPTIONS,
  DOSAGE_FORM_OPTIONS,
  DRUG_LICENCE_OPTIONS,
  PRODUCT_SEGMENT_OPTIONS,
  QUANTITY_RANGE_OPTIONS,
  buildAssistantSummary,
  type AssistantPath,
  type FranchiseDraft,
  type ManufacturingDraft,
} from "@/lib/enquiry-assistant";
import { PCD_STATES } from "@/lib/pcd-states";
import { buildWhatsAppHref } from "@/lib/site-contact";

export function EnquiryAssistant({
  whatsappNumber,
  turnstileSiteKey,
}: {
  whatsappNumber: string;
  turnstileSiteKey?: string | null;
}) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [path, setPath] = useState<AssistantPath>("manufacturing");
  const [mfg, setMfg] = useState<ManufacturingDraft>({
    dosageForms: [],
    quantityRange: "",
    brandReady: "",
  });
  const [franchise, setFranchise] = useState<FranchiseDraft>({
    state: "",
    district: "",
    drugLicenceStatus: "",
    productSegment: "",
  });
  const reduced = useReducedMotion();

  const summary = useMemo(
    () => buildAssistantSummary(path, mfg, franchise),
    [path, mfg, franchise]
  );

  const waHref = useMemo(
    () => buildWhatsAppHref(whatsappNumber, `Hello Zencell Healthcare,\n\n${summary}`),
    [whatsappNumber, summary]
  );

  const toggleDosageForm = (form: string) => {
    setMfg((prev) => ({
      ...prev,
      dosageForms: prev.dosageForms.includes(form)
        ? prev.dosageForms.filter((f) => f !== form)
        : [...prev.dosageForms, form],
    }));
  };

  const formKey = `${path}-${step}-${summary.length}`;
  const enquiryType = path === "manufacturing" ? "BRAND_OWNER" : "PCD_FRANCHISE";

  const stepMotion = reduced
    ? { initial: { opacity: 1 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : { initial: { opacity: 0, x: 12 }, animate: { opacity: 1, x: 0 }, exit: { opacity: 0, x: -12 } };

  return (
    <div className="glass-card-strong overflow-hidden border border-[#0B1F3A]/10 p-5 sm:p-8">
      {/* Header & progress indicator */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#0B1F3A]/8 pb-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0D727D]">
            Enquiry assistant
          </p>
          <p className="mt-0.5 text-sm text-[#42546b]">
            Step {step} of 3 — Guided form (not an AI chatbot)
          </p>
        </div>
        <div className="flex items-center gap-1.5" aria-label={`Step ${step} of 3`}>
          {([1, 2, 3] as const).map((n) => (
            <span
              key={n}
              className={`h-2 rounded-full transition-all duration-200 ${
                n === step
                  ? "w-7 bg-[#0D727D]"
                  : n < step
                    ? "w-3 bg-[#12919E]/60"
                    : "w-3 bg-[#0B1F3A]/15"
              }`}
            />
          ))}
        </div>
      </div>

      <div className="pt-5">
        <AnimatePresence mode="wait">
          {step === 1 ? (
            <motion.div
              key="step-1"
              {...stepMotion}
              transition={{ duration: reduced ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-5"
            >
              <h3 className="text-xl font-semibold text-[#0B1F3A]">
                What would you like to enquire about?
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    setPath("manufacturing");
                    setStep(2);
                  }}
                  className={`flex min-h-[112px] flex-col items-start rounded-2xl border p-5 text-left transition-colors ${
                    path === "manufacturing"
                      ? "border-[#0D727D] bg-[#eef6f8]"
                      : "border-[#0B1F3A]/12 bg-white hover:border-[#12919E]/50"
                  }`}
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#0D727D] shadow-sm ring-1 ring-[#12919E]/20">
                    <Building2 className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="mt-3 text-base font-semibold text-[#0B1F3A]">
                    Third-Party Manufacturing
                  </span>
                  <span className="mt-1 text-sm text-[#42546b]">
                    Dosage form, quantity range &amp; brand status
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPath("franchise");
                    setStep(2);
                  }}
                  className={`flex min-h-[112px] flex-col items-start rounded-2xl border p-5 text-left transition-colors ${
                    path === "franchise"
                      ? "border-[#0D727D] bg-[#eef6f8]"
                      : "border-[#0B1F3A]/12 bg-white hover:border-[#12919E]/50"
                  }`}
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#0D727D] shadow-sm ring-1 ring-[#12919E]/20">
                    <Network className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="mt-3 text-base font-semibold text-[#0B1F3A]">
                    PCD Pharma Franchise
                  </span>
                  <span className="mt-1 text-sm text-[#42546b]">
                    State, district, licence &amp; product segment
                  </span>
                </button>
              </div>
            </motion.div>
          ) : null}

          {step === 2 ? (
            <motion.div
              key={`step-2-${path}`}
              {...stepMotion}
              transition={{ duration: reduced ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-6"
            >
              {path === "manufacturing" ? (
                <>
                  <div>
                    <h3 className="text-xl font-semibold text-[#0B1F3A]">
                      Manufacturing details
                    </h3>
                    <p className="mt-1 text-sm text-[#42546b]">
                      Select one or more options — you can edit the summary next.
                    </p>
                  </div>

                  {/* Dosage form */}
                  <div className="space-y-2.5">
                    <p className="text-sm font-semibold text-[#0B1F3A]">Dosage form(s)</p>
                    <div className="flex flex-wrap gap-2">
                      {DOSAGE_FORM_OPTIONS.map((form) => {
                        const selected = mfg.dosageForms.includes(form);
                        return (
                          <button
                            key={form}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => toggleDosageForm(form)}
                            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors ${
                              selected
                                ? "border-[#0D727D] bg-[#0D727D] text-white"
                                : "border-[#0B1F3A]/15 bg-white text-[#0B1F3A] hover:border-[#12919E]"
                            }`}
                          >
                            {selected ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                            {form}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Quantity range */}
                  <div className="space-y-2.5">
                    <p className="text-sm font-semibold text-[#0B1F3A]">Quantity range</p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {QUANTITY_RANGE_OPTIONS.map((opt) => {
                        const selected = mfg.quantityRange === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => setMfg((p) => ({ ...p, quantityRange: opt }))}
                            className={`min-h-[44px] rounded-xl border px-4 py-2 text-left text-sm font-medium transition-colors ${
                              selected
                                ? "border-[#0D727D] bg-[#eef6f8] text-[#0B1F3A]"
                                : "border-[#0B1F3A]/15 bg-white text-[#42546b] hover:border-[#12919E] hover:text-[#0B1F3A]"
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Brand name ready */}
                  <div className="space-y-2.5">
                    <p className="text-sm font-semibold text-[#0B1F3A]">Brand name ready?</p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {BRAND_READY_OPTIONS.map((opt) => {
                        const selected = mfg.brandReady === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => setMfg((p) => ({ ...p, brandReady: opt }))}
                            className={`min-h-[44px] rounded-xl border px-4 py-2 text-left text-sm font-medium transition-colors ${
                              selected
                                ? "border-[#0D727D] bg-[#eef6f8] text-[#0B1F3A]"
                                : "border-[#0B1F3A]/15 bg-white text-[#42546b] hover:border-[#12919E] hover:text-[#0B1F3A]"
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <h3 className="text-xl font-semibold text-[#0B1F3A]">
                      PCD franchise details
                    </h3>
                    <p className="mt-1 text-sm text-[#42546b]">
                      Share your preferred region and segment — our team confirms availability directly.
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block space-y-1.5 text-sm">
                      <span className="font-semibold text-[#0B1F3A]">State</span>
                      <select
                        value={franchise.state}
                        onChange={(e) => setFranchise((p) => ({ ...p, state: e.target.value }))}
                        className="h-12 w-full rounded-xl border border-[#0B1F3A]/18 bg-white px-3 text-base text-[#0B1F3A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#12919E]"
                      >
                        <option value="">Select state</option>
                        {PCD_STATES.map((s) => (
                          <option key={s.slug} value={s.name}>
                            {s.name}
                          </option>
                        ))}
                        <option value="Other">Other state / UT</option>
                      </select>
                    </label>

                    <label className="block space-y-1.5 text-sm">
                      <span className="font-semibold text-[#0B1F3A]">District</span>
                      <input
                        type="text"
                        value={franchise.district}
                        onChange={(e) => setFranchise((p) => ({ ...p, district: e.target.value }))}
                        placeholder="e.g. Haridwar"
                        className="h-12 w-full rounded-xl border border-[#0B1F3A]/18 bg-white px-3 text-base text-[#0B1F3A] placeholder:text-[#64748b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#12919E]"
                      />
                    </label>
                  </div>

                  {/* Drug licence status */}
                  <div className="space-y-2.5">
                    <p className="text-sm font-semibold text-[#0B1F3A]">Drug licence status</p>
                    <div className="grid gap-2 sm:grid-cols-3">
                      {DRUG_LICENCE_OPTIONS.map((opt) => {
                        const selected = franchise.drugLicenceStatus === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => setFranchise((p) => ({ ...p, drugLicenceStatus: opt }))}
                            className={`min-h-[44px] rounded-xl border px-3 py-2 text-left text-sm font-medium transition-colors ${
                              selected
                                ? "border-[#0D727D] bg-[#eef6f8] text-[#0B1F3A]"
                                : "border-[#0B1F3A]/15 bg-white text-[#42546b] hover:border-[#12919E] hover:text-[#0B1F3A]"
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Product segment */}
                  <div className="space-y-2.5">
                    <p className="text-sm font-semibold text-[#0B1F3A]">Product segment</p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {PRODUCT_SEGMENT_OPTIONS.map((opt) => {
                        const selected = franchise.productSegment === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => setFranchise((p) => ({ ...p, productSegment: opt }))}
                            className={`min-h-[44px] rounded-xl border px-4 py-2 text-left text-sm font-medium transition-colors ${
                              selected
                                ? "border-[#0D727D] bg-[#eef6f8] text-[#0B1F3A]"
                                : "border-[#0B1F3A]/15 bg-white text-[#42546b] hover:border-[#12919E] hover:text-[#0B1F3A]"
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              <div className="flex flex-col-reverse gap-3 border-t border-[#0B1F3A]/8 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="site-btn-secondary w-full sm:w-auto"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="site-btn-primary w-full sm:w-auto"
                >
                  Review &amp; continue
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </motion.div>
          ) : null}

          {step === 3 ? (
            <motion.div
              key="step-3"
              {...stepMotion}
              transition={{ duration: reduced ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-xl font-semibold text-[#0B1F3A]">
                    Review &amp; send your enquiry
                  </h3>
                  <p className="mt-1 text-sm text-[#42546b]">
                    Edit your summary below if needed, then submit or send directly on WhatsApp.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[#0D727D] hover:text-[#0B1F3A]"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Edit choices
                </button>
              </div>

              <PublicEnquiryForm
                key={formKey}
                type={enquiryType}
                source="WEBSITE"
                compact
                submitLabel="Submit enquiry"
                turnstileSiteKey={turnstileSiteKey}
                defaultValues={{
                  message: summary,
                  ...(path === "manufacturing"
                    ? {
                        product_category: mfg.dosageForms.join(", "),
                        expected_monthly_qty: mfg.quantityRange,
                      }
                    : {
                        state: franchise.state,
                        district: franchise.district,
                      }),
                }}
                fields={[
                  { name: "name", label: "Full name", required: true, placeholder: "Your name" },
                  { name: "mobile", label: "Mobile number", required: true, placeholder: "+91..." },
                  {
                    name: "message",
                    label: "Editable enquiry summary",
                    textarea: true,
                    full: true,
                    placeholder: "Edit any detail before submitting",
                  },
                  { name: "email", label: "Email", type: "email", optional: true, placeholder: "you@company.com" },
                  ...(path === "manufacturing"
                    ? [{ name: "company", label: "Company / Brand name", optional: true, placeholder: "Optional" }]
                    : [
                        { name: "state", label: "State", optional: true },
                        { name: "district", label: "District", optional: true },
                      ]),
                ]}
              />

              <div className="flex flex-col gap-3 rounded-xl border border-[#12919E]/20 bg-[#eef6f8] p-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-[#0B1F3A]/85">
                  Prefer WhatsApp? Send this summary straight to our team.
                </p>
                <TrackedLink
                  href={waHref}
                  target="_blank"
                  rel="noreferrer"
                  eventName="whatsapp_click"
                  eventParams={{ location: "enquiry_assistant", path }}
                  className="site-btn-teal w-full shrink-0 sm:w-auto"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  Send on WhatsApp
                </TrackedLink>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </div>
  );
}
