import { Suspense } from "react";
import Link from "next/link";
import Container from "../../components/ui/Container";
import CrmTableSkeleton from "@/components/skeletons/crm-table-skeleton";
import { getEnquiries } from "@/actions/crm/enquiries/get-enquiries";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ENQUIRY_TYPE_LABELS } from "@/lib/enquiries";

type Category = {
  key: string;
  label: string;
  description: string;
  enquiryType?: "PCD_FRANCHISE" | "BRAND_OWNER" | "EXPORT";
  assumption?: string;
  links: { label: string; href: string }[];
  shows: string[];
};

const CATEGORIES: Category[] = [
  {
    key: "pcd",
    label: "PCD Franchise",
    description: "Franchise/PCD partners inquiring for territory-wise monopoly distribution.",
    enquiryType: "PCD_FRANCHISE",
    links: [
      { label: "PCD enquiries", href: "/crm/enquiries?type=PCD_FRANCHISE" },
      { label: "Accounts", href: "/crm/accounts" },
      { label: "Contacts", href: "/crm/contacts" },
    ],
    shows: ["Enquiry → qualification → agreement → first order", "Territory, drug license/GST, assigned owner", "Linked account/contact once converted"],
  },
  {
    key: "third-party",
    label: "Third-Party Manufacturing",
    description: "Brand owners outsourcing manufacturing (loan license / contract manufacturing).",
    enquiryType: "BRAND_OWNER",
    links: [
      { label: "Brand owner enquiries", href: "/crm/enquiries?type=BRAND_OWNER" },
      { label: "Products", href: "/crm/products" },
      { label: "Contracts", href: "/crm/contracts" },
    ],
    shows: ["Product/pack requirements and quotation status", "Sample/negotiation/order milestones", "Linked contracts and account records"],
  },
  {
    key: "export",
    label: "Export",
    description: "International buyers and export inquiries.",
    enquiryType: "EXPORT",
    links: [
      { label: "Export enquiries", href: "/crm/enquiries?type=EXPORT" },
      { label: "Accounts", href: "/crm/accounts" },
      { label: "Contracts", href: "/crm/contracts" },
    ],
    shows: ["Country/market requirement and documentation status", "Quotation → shipment milestones", "Linked account/contact/contract records"],
  },
  {
    key: "hm",
    label: "HM (Hospital / Institutional)",
    description: "Hospital/institutional business category. No dedicated enquiry type or role exists in the current system.",
    assumption: "Business category pending owner confirmation. HM meaning/ownership is not confirmed; treated as a view tag only. No schema/role enum change.",
    links: [
      { label: "All enquiries", href: "/crm/enquiries" },
      { label: "Accounts", href: "/crm/accounts" },
      { label: "Opportunities", href: "/crm/opportunities" },
    ],
    shows: ["Institutional accounts and contacts (when identified)", "Opportunities/contracts for institutional supply", "Manual tagging/process to be confirmed by owner"],
  },
  {
    key: "ari",
    label: "ARI",
    description: "ARI business category. Definition and ownership are not confirmed in the current codebase or schema.",
    assumption: "Business category pending owner confirmation. ARI meaning/ownership is not confirmed; treated as a view tag only. No schema/role enum change.",
    links: [
      { label: "All enquiries", href: "/crm/enquiries" },
      { label: "Accounts", href: "/crm/accounts" },
      { label: "Opportunities", href: "/crm/opportunities" },
    ],
    shows: ["Accounts/opportunities once ARI definition is confirmed", "Owner/responsibility assignment to be confirmed", "Manual tagging/process to be confirmed by owner"],
  },
];

const PartnersContent = async () => {
  let enquiries: Awaited<ReturnType<typeof getEnquiries>> = [];
  try {
    enquiries = await getEnquiries();
  } catch {
    enquiries = [];
  }

  const counts: Record<string, number> = {};
  for (const e of enquiries as any[]) {
    counts[e.type] = (counts[e.type] || 0) + 1;
  }

  return (
    <div className="space-y-6">
      <Card className="border-amber-200 bg-amber-50/40">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Scope note (data-safe)</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-1">
          <p>This view groups existing CRM records by business category. It does <span className="font-medium text-foreground">not</span> add role enums, permissions, or schema fields.</p>
          <p><span className="font-medium text-foreground">HM / ARI:</span> labels are shown as business categories pending owner confirmation. No responsibility, routing, or ownership is assigned by the system.</p>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {CATEGORIES.map((c) => {
          const count = c.enquiryType ? (counts[c.enquiryType] || 0) : null;
          return (
            <Card key={c.key} className="flex flex-col">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base">{c.label}</CardTitle>
                  {count !== null ? (
                    <Badge variant="secondary">{count} enquiries</Badge>
                  ) : (
                    <Badge variant="outline">Unmapped</Badge>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">{c.description}</p>
                {c.assumption ? (
                  <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1">{c.assumption}</p>
                ) : null}
              </CardHeader>
              <CardContent className="flex-1 space-y-3">
                <div>
                  <div className="text-xs font-medium text-muted-foreground mb-1">What this view should show</div>
                  <ul className="text-sm list-disc pl-4 space-y-1">
                    {c.shows.map((s) => <li key={s}>{s}</li>)}
                  </ul>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {c.links.map((l) => (
                    <Link key={l.href + l.label} href={l.href} className="text-xs text-primary hover:underline border rounded px-2 py-1">
                      {l.label}
                    </Link>
                  ))}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Enquiry type mapping (current system)</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          <div className="rounded-md border overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/30">
                  <th className="text-left p-2 font-medium">Business category</th>
                  <th className="text-left p-2 font-medium">System enquiry type</th>
                  <th className="text-left p-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b"><td className="p-2">PCD Franchise</td><td className="p-2">{ENQUIRY_TYPE_LABELS.PCD_FRANCHISE} (<code>PCD_FRANCHISE</code>)</td><td className="p-2">Mapped</td></tr>
                <tr className="border-b"><td className="p-2">Third-Party Manufacturing</td><td className="p-2">{ENQUIRY_TYPE_LABELS.BRAND_OWNER} (<code>BRAND_OWNER</code>)</td><td className="p-2">Mapped (label covers brand owner / third-party)</td></tr>
                <tr className="border-b"><td className="p-2">Export</td><td className="p-2">{ENQUIRY_TYPE_LABELS.EXPORT} (<code>EXPORT</code>)</td><td className="p-2">Mapped</td></tr>
                <tr className="border-b"><td className="p-2">HM (Hospital / Institutional)</td><td className="p-2">None</td><td className="p-2 text-amber-700">Assumption / pending confirmation</td></tr>
                <tr><td className="p-2">ARI</td><td className="p-2">None</td><td className="p-2 text-amber-700">Assumption / pending confirmation</td></tr>
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

const PartnersPage = async () => {
  return (
    <Container
      title="Partner Operations"
      description="Business-category view over existing enquiries, accounts, and contracts (HM/ARI pending owner confirmation)"
    >
      <Suspense fallback={<CrmTableSkeleton />}>
        <PartnersContent />
      </Suspense>
    </Container>
  );
};

export default PartnersPage;
