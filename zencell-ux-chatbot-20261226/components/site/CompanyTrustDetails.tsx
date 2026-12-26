import { Building2, Mail, MapPin, ShieldCheck } from "lucide-react";
import type { PublicConfirmedCompanyDetails } from "@/lib/trust-settings";

export function CompanyTrustDetails({
  details,
  variant = "card",
}: {
  details: PublicConfirmedCompanyDetails;
  variant?: "card" | "footer";
}) {
  const hasExtraDetails = Boolean(
    details.address || details.drugLicenseNo || details.gstin || details.fssaiNo || details.email
  );

  if (variant === "footer") {
    return (
      <div className="space-y-1.5 text-xs leading-5 text-slate-300">
        <p className="font-semibold text-white">{details.brandName}</p>
        {details.address ? (
          <p className="whitespace-pre-line text-slate-400">{details.address}</p>
        ) : null}
        {details.drugLicenseNo ? (
          <p>
            <span className="text-slate-400">Drug Licences: </span>
            <span>{details.drugLicenseNo}</span>
          </p>
        ) : null}
        {details.gstin ? (
          <p>
            <span className="text-slate-400">GSTIN: </span>
            <span>{details.gstin}</span>
          </p>
        ) : null}
        {details.fssaiNo ? (
          <p>
            <span className="text-slate-400">FSSAI: </span>
            <span>{details.fssaiNo}</span>
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="surface-card p-6">
      <div className="flex items-center gap-2">
        <Building2 className="h-4 w-4 text-accent" aria-hidden="true" />
        <h3 className="font-display text-lg font-semibold text-primary">Company details</h3>
      </div>
      <div className="mt-4 space-y-3 text-sm text-muted-foreground">
        <p className="font-semibold text-primary">{details.brandName}</p>
        {details.address ? (
          <p className="flex items-start gap-2.5">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            <span className="whitespace-pre-line">{details.address}</span>
          </p>
        ) : null}
        {details.email ? (
          <p className="flex items-start gap-2.5">
            <Mail className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            <a className="text-primary hover:text-accent" href={`mailto:${details.email}`}>
              {details.email}
            </a>
          </p>
        ) : null}
        {(details.drugLicenseNo || details.gstin || details.fssaiNo) ? (
          <div className="flex items-start gap-2.5 border-t border-border/60 pt-3">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            <div className="space-y-1 text-xs leading-5">
              {details.drugLicenseNo ? (
                <p>
                  <span className="font-semibold text-primary">Drug Licences:</span>{" "}
                  {details.drugLicenseNo}
                </p>
              ) : null}
              {details.gstin ? (
                <p>
                  <span className="font-semibold text-primary">GSTIN:</span> {details.gstin}
                </p>
              ) : null}
              {details.fssaiNo ? (
                <p>
                  <span className="font-semibold text-primary">FSSAI:</span> {details.fssaiNo}
                </p>
              ) : null}
            </div>
          </div>
        ) : null}
        {!hasExtraDetails ? (
          <p className="text-xs leading-5 text-muted-foreground">
            Additional registration and facility details are shared directly upon verified business enquiry.
          </p>
        ) : null}
      </div>
    </div>
  );
}
