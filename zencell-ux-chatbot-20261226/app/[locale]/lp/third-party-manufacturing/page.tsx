import type { Metadata } from "next";
import { getPublishedSiteSettings } from "@/actions/cms/public";
import { PublicEnquiryForm } from "../../(site)/components/PublicEnquiryForm";

export const metadata: Metadata = {
  title: "Third-Party Manufacturing Enquiry | Zencell Healthcare",
  description: "Submit your third-party pharma manufacturing requirement to Zencell Healthcare.",
};

export default async function ThirdPartyLandingPage() {
  const settings = await getPublishedSiteSettings().catch(() => null);

  return (
    <div>
      <section className="clinical-hero-wash lab-grid-bg border-b border-[#0B1F3A]/8">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="site-eyebrow">Third-Party Manufacturing</p>
            <h1 className="site-heading mt-4 text-4xl font-semibold">Manufacture your brand with confidence.</h1>
            <p className="site-lead mt-4">Share your product and quantity requirements. Zencell Healthcare will review and respond professionally.</p>
            <div className="mt-6 space-y-2.5 text-sm text-[#0B1F3A]/85">
              {["Contract manufacturing enquiries", "Packaging & quantity planning", "Professional follow-up"].map((t) => (
                <div key={t} className="flex items-center gap-2.5"><span className="h-2 w-2 rounded-full bg-[#12919E]" />{t}</div>
              ))}
            </div>
          </div>
          <div id="enquiry" className="glass-card-strong p-6 text-[#0B1F3A]">
            <h2 className="text-xl font-semibold text-[#0B1F3A]">Get manufacturing quote</h2>
            <p className="mt-1 mb-5 text-sm text-[#42546b]">Tell us what you need.</p>
            <PublicEnquiryForm
              type="BRAND_OWNER"
              source="LANDING_PAGE"
              turnstileSiteKey={settings?.turnstile_site_key}
              submitLabel="Submit requirement"
              compact
              fields={[
                { name: "name", label: "Full name", required: true },
                { name: "company", label: "Company / Brand", required: true },
                { name: "mobile", label: "Mobile", required: true },
                { name: "email", label: "Email", type: "email" },
                { name: "product_category", label: "Product category" },
                { name: "products_interest", label: "Products of interest" },
                { name: "expected_monthly_qty", label: "Expected monthly qty" },
                { name: "own_brand", label: "Own brand?", booleanSelect: true },
                { name: "message", label: "Requirements", textarea: true, full: true },
              ]}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
