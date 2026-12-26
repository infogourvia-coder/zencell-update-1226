import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { prismadb } from "@/lib/prisma";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { escapeCsvCell } from "@/lib/catalogue-cms";

const EXPORT_HEADERS = [
  "code",
  "name",
  "slug",
  "generic",
  "strength",
  "composition",
  "form",
  "category",
  "packaging",
  "veterinary",
  "exportOnly",
  "manufacturer",
  "licenceRef",
  "approvalDate",
  "status",
  "draftReason",
  "duplicateOf",
  "featuredRank",
  "image",
  "brandName",
  "packSize",
  "seoTitle",
  "seoDescription",
  "remarks",
] as const;

export async function GET(req: NextRequest) {
  try {
    await requireRole(["admin", "manager"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (e instanceof AuthorizationError) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    throw e;
  }

  const format = (req.nextUrl.searchParams.get("format") || "csv").toLowerCase();
  const rows = await prismadb.crm_Products.findMany({
    where: { deletedAt: null },
    orderBy: [{ category_slug: "asc" }, { code: "asc" }, { name: "asc" }],
    select: {
      code: true,
      name: true,
      slug: true,
      generic_name: true,
      strength: true,
      composition: true,
      dosage_form: true,
      category_slug: true,
      packaging: true,
      veterinary: true,
      exportOnly: true,
      manufacturer: true,
      licenceRef: true,
      approvalDate: true,
      status: true,
      draftReason: true,
      duplicateOf: true,
      featuredRank: true,
      image: true,
      brand_name: true,
      pack_size: true,
      seoTitle: true,
      seoDescription: true,
      remarks: true,
    },
  });

  const mapped = rows.map((r) => ({
    code: r.code || "",
    name: r.name,
    slug: r.slug || "",
    generic: r.generic_name || "",
    strength: r.strength || "",
    composition: r.composition || "",
    form: r.dosage_form || "",
    category: r.category_slug || "",
    packaging: r.packaging || "",
    veterinary: r.veterinary ? "true" : "false",
    exportOnly: r.exportOnly ? "true" : "false",
    manufacturer: r.manufacturer || "",
    licenceRef: r.licenceRef || "",
    approvalDate: r.approvalDate ? r.approvalDate.toISOString().slice(0, 10) : "",
    status: r.status === "ACTIVE" ? "published" : "draft",
    draftReason: r.draftReason || "",
    duplicateOf: (r.duplicateOf || []).join(", "),
    featuredRank: r.featuredRank ?? "",
    image: r.image || "",
    brandName: r.brand_name || "",
    packSize: r.pack_size || "",
    seoTitle: r.seoTitle || "",
    seoDescription: r.seoDescription || "",
    remarks: r.remarks || "",
  }));

  if (format === "xlsx") {
    const wb = new ExcelJS.Workbook();
    const sheet = wb.addWorksheet("Catalogue");
    sheet.columns = EXPORT_HEADERS.map((h) => ({ header: h, key: h, width: h === "composition" ? 42 : 20 }));
    sheet.getRow(1).font = { bold: true };
    mapped.forEach((row) => sheet.addRow(row));
    const buffer = await wb.xlsx.writeBuffer();
    return new NextResponse(Buffer.from(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="zencell-catalogue-export.xlsx"',
        "Cache-Control": "no-store",
      },
    });
  }

  const lines = [
    EXPORT_HEADERS.join(","),
    ...mapped.map((row) => EXPORT_HEADERS.map((h) => escapeCsvCell((row as any)[h])).join(",")),
  ];
  return new NextResponse(lines.join("\r\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="zencell-catalogue-export.csv"',
      "Cache-Control": "no-store",
    },
  });
}
