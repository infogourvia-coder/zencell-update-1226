import { NextResponse } from "next/server";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { getEnquiries } from "@/actions/crm/enquiries/get-enquiries";
import { escapeCsvCell } from "@/lib/catalogue-cms";

const HEADERS = [
  "ref_id",
  "date",
  "type",
  "status",
  "stage",
  "source",
  "source_page",
  "product",
  "name",
  "firm_or_company",
  "mobile",
  "email",
  "state",
  "district",
  "utm_campaign",
  "utm_term",
  "owner",
  "latest_note",
] as const;

export async function GET() {
  try {
    await requireRole(["admin", "manager"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (e instanceof AuthorizationError) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    throw e;
  }

  const rows = await getEnquiries();
  const lines = [
    HEADERS.join(","),
    ...rows.map((r: any) =>
      [
        r.ref_id,
        r.createdAt ? new Date(r.createdAt).toISOString() : "",
        r.type,
        r.status,
        r.stage,
        r.source,
        r.landing_page || r.referrer || "",
        r.products_interest || r.product_category || "",
        r.name,
        r.firm_name || r.company || "",
        r.mobile || "",
        r.email || "",
        r.state || "",
        r.district || "",
        r.utm_campaign || "",
        r.utm_term || "",
        r.assigned_to_user?.name || "",
        r.notes?.[0]?.body || "",
      ]
        .map(escapeCsvCell)
        .join(",")
    ),
  ];

  return new NextResponse(lines.join("\r\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="zencell-leads-export.csv"',
      "Cache-Control": "no-store",
    },
  });
}
