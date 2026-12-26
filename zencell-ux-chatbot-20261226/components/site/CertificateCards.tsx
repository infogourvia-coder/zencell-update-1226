"use client";

import { useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ExternalLink, Eye, FileText, X } from "lucide-react";
import type { CertificateItem } from "@/lib/trust-settings";

function isPdfUrl(url?: string): boolean {
  if (!url) return false;
  return /\.pdf($|\?)/i.test(url);
}

/**
 * Displays ONLY admin-published certificates.
 * Strictly returns null when no certificates are published.
 * Never draws or generates ISO/GMP/WHO logos — uses owner-supplied mark image
 * unmodified when provided, or a plain-text badge otherwise.
 */
export function CertificateCards({
  certificates,
  title = "Certificates & Registrations",
}: {
  certificates: CertificateItem[];
  title?: string;
}) {
  const [selected, setSelected] = useState<CertificateItem | null>(null);
  const visible = certificates.filter((c) => c.published === true);

  if (visible.length === 0) return null;

  return (
    <section className="section-shell py-10 sm:py-14">
      <div className="mb-6">
        <p className="site-eyebrow">Verified Documents</p>
        <h2 className="site-heading mt-2 text-2xl font-semibold sm:text-3xl">{title}</h2>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((cert) => {
          const isPdf = isPdfUrl(cert.fileUrl);
          const isApplied = cert.status === "applied";

          return (
            <article
              key={cert.id}
              className="glass-card flex h-full flex-col overflow-hidden border border-[#0B1F3A]/10"
            >
              {/* Preview area (image thumbnail or clean PDF card) */}
              {cert.fileUrl ? (
                <div className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden border-b border-[#0B1F3A]/8 bg-white">
                  {isPdf ? (
                    <div className="flex flex-col items-center gap-2 text-[#0D727D]">
                      <FileText className="h-10 w-10" aria-hidden="true" />
                      <span className="text-xs font-semibold uppercase tracking-wider">
                        PDF Document
                      </span>
                    </div>
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={cert.fileUrl}
                      alt={`${cert.title} preview`}
                      loading="lazy"
                      className="h-full w-full object-contain p-3"
                    />
                  )}
                </div>
              ) : null}

              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <span
                    className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                      isApplied
                        ? "bg-amber-100 text-amber-900"
                        : "bg-[#eef6f8] text-[#0D727D]"
                    }`}
                  >
                    {isApplied ? "Applied" : "Published"}
                  </span>

                  {/* Supplied unmodified certification mark only */}
                  {cert.markUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={cert.markUrl}
                      alt={`${cert.title} mark`}
                      className="h-9 w-auto object-contain"
                    />
                  ) : null}
                </div>

                <h3 className="mt-3 text-lg font-semibold leading-snug text-[#0B1F3A]">
                  {cert.title}
                </h3>

                <dl className="mt-3 flex-1 space-y-1.5 text-sm text-[#42546b]">
                  {cert.number ? (
                    <div>
                      <dt className="inline font-semibold text-[#0B1F3A]">No.: </dt>
                      <dd className="inline font-mono text-xs">{cert.number}</dd>
                    </div>
                  ) : null}
                  {cert.issuer ? (
                    <div>
                      <dt className="inline font-semibold text-[#0B1F3A]">Issuer: </dt>
                      <dd className="inline">{cert.issuer}</dd>
                    </div>
                  ) : null}
                  {cert.validity ? (
                    <div>
                      <dt className="inline font-semibold text-[#0B1F3A]">Validity: </dt>
                      <dd className="inline">{cert.validity}</dd>
                    </div>
                  ) : null}
                </dl>

                {cert.fileUrl ? (
                  <div className="mt-5 flex gap-2">
                    {isPdf ? (
                      <a
                        href={cert.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="site-btn-secondary w-full"
                      >
                        <ExternalLink className="h-4 w-4" aria-hidden="true" />
                        View PDF
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setSelected(cert)}
                        className="site-btn-secondary w-full"
                      >
                        <Eye className="h-4 w-4" aria-hidden="true" />
                        View
                      </button>
                    )}
                  </div>
                ) : null}
              </div>
            </article>
          );
        })}
      </div>

      {/* Image preview modal */}
      <DialogPrimitive.Root open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[#0B1F3A]/60 backdrop-blur-[2px]" />
          <DialogPrimitive.Content className="site-theme fixed left-1/2 top-1/2 z-50 w-[min(92vw,780px)] max-h-[90vh] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl bg-white shadow-2xl focus:outline-none">
            <div className="flex items-center justify-between border-b border-[#0B1F3A]/10 px-5 py-3.5">
              <div>
                <DialogPrimitive.Title className="text-base font-semibold text-[#0B1F3A]">
                  {selected?.title}
                </DialogPrimitive.Title>
                {selected?.number ? (
                  <DialogPrimitive.Description className="font-mono text-xs text-[#42546b]">
                    {selected.number}
                  </DialogPrimitive.Description>
                ) : null}
              </div>
              <DialogPrimitive.Close
                aria-label="Close certificate preview"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#0B1F3A]/15 bg-white text-[#0B1F3A] hover:bg-slate-50"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </DialogPrimitive.Close>
            </div>
            {selected?.fileUrl ? (
              <div className="max-h-[75vh] overflow-auto bg-[#F5F9FA] p-4 text-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={selected.fileUrl}
                  alt={selected.title}
                  className="mx-auto max-h-[68vh] w-auto rounded-lg object-contain shadow-sm"
                />
              </div>
            ) : null}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </section>
  );
}
