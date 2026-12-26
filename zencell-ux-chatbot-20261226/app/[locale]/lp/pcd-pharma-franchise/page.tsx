import type { Metadata } from "next";
import { getPublishedSiteSettings } from "@/actions/cms/public";
import { PublicEnquiryForm } from "../../(site)/components/PublicEnquiryForm";
import { TerritoryCheck } from "../../(site)/pcd-pharma-franchise/territory-check";

export const metadata: Metadata = {
  title: "PCD Pharma Franchise Enquiry | Zencell Healthcare",
  description: "Apply for PCD pharma franchise opportunities with Zencell Healthcare.",
};

export default async function PcdLandingPage() {
  const settings = await getPublishedSiteSettings().catch(() => null);

  return (
    <div>
      <section className="clinical-hero-wash lab-grid-bg border-b border-[#0B1F3A]/8">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="site-eyebrow">PCD Pharma Franchise</p>
            <h1 className="site-heading mt-4 text-4xl font-semibold">Start your PCD franchise enquiry.</h1>
            <p className="site-lead mt-4">Quality-focused products, territory discussion, and professional support from Zencell Healthcare.</p>
            <div className="mt-6 space-y-2.5 text-sm text-[#0B1F3A]/85">
              {["Monopoly/territory discussion", "Product & promotional support", "Responsive business follow-up"].map((t) => (
                <div key={t} className="flex items-center gap-2.5"><span className="h-2 w-2 rounded-full bg-[#12919E]" />{t}</div>
              ))}
            </div>
          </div>
          <div id="enquiry" className="glass-card-strong p-6 text-[#0B1F3A]">
            <h2 className="text-xl font-semibold text-[#0B1F3A]">Get franchise details</h2>
            <p className="mt-1 mb-5 text-sm text-[#42546b]">Submit your details. Our team will contact you.</p>
            <PublicEnquiryForm
              type="PCD_FRANCHISE"
              source="LANDING_PAGE"
              turnstileSiteKey={settings?.turnstile_site_key}
              submitLabel="Request details"
              compact
              fields={[
                { name: "name", label: "Full name", required: true },
                { name: "mobile", label: "Mobile", required: true },
                { name: "email", label: "Email", type: "email" },
                { name: "state", label: "State", required: true },
                { name: "district", label: "District", required: true },
                { name: "territory_wanted", label: "Territory wanted" },
                { name: "current_business", label: "Current business" },
                { name: "drug_license_no", label: "Drug license no." },
                { name: "message", label: "Message", textarea: true, full: true },
              ]}
            />
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="rounded-2xl border bg-slate-50 p-5">
          <h2 className="text-lg font-semibold text-[#0b2a4a]">Check territory availability</h2>
          <p className="mt-1 text-sm text-slate-600">Quick check before you apply.</p>
          <div className="mt-4 max-w-xl"><TerritoryCheck /></div>
        </div>
      </section>
    </div>
  );
}
