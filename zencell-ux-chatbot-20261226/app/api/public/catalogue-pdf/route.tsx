import React from "react";
import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { NextResponse } from "next/server";
import { prismadb } from "@/lib/prisma";
import {
  CATALOGUE_CATEGORY_MAP,
  PUBLIC_PRODUCT_LIST_SELECT,
  extractPharmacopoeia,
} from "@/lib/catalogue";
import { DEFAULT_PUBLIC_PHONE_DISPLAY, SITE_URL } from "@/lib/site-contact";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type PdfProductRow = {
  code: string | null;
  name: string;
  composition: string | null;
  strength: string | null;
  dosage_form: string | null;
  category_slug: string | null;
  veterinary: boolean;
  exportOnly: boolean;
};

const styles = StyleSheet.create({
  page: { padding: 28, fontSize: 9, fontFamily: "Helvetica", color: "#0B1F3A" },
  header: { borderBottomWidth: 1.5, borderBottomColor: "#0D727D", paddingBottom: 10, marginBottom: 14 },
  brand: { fontSize: 16, fontWeight: 700, color: "#0B1F3A" },
  subtitle: { fontSize: 9.5, color: "#0D727D", marginTop: 3 },
  meta: { fontSize: 8, color: "#42546b", marginTop: 4 },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#0B1F3A",
    color: "#ffffff",
    paddingVertical: 5,
    paddingHorizontal: 6,
    fontSize: 8,
    fontWeight: 700,
  },
  row: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: "#cbd5e1",
    paddingVertical: 5,
    paddingHorizontal: 6,
    fontSize: 8,
  },
  rowAlt: { backgroundColor: "#f8fafc" },
  colCode: { width: "12%", paddingRight: 4 },
  colName: { width: "25%", paddingRight: 6, fontWeight: 700 },
  colComp: { width: "43%", paddingRight: 6 },
  colForm: { width: "20%" },
  badge: { fontSize: 7, color: "#B71C1C", marginTop: 2 },
  footer: { marginTop: 14, borderTopWidth: 0.5, borderTopColor: "#cbd5e1", paddingTop: 8, fontSize: 7.5, color: "#64748b" },
  empty: { padding: 20, fontSize: 9.5, color: "#42546b" },
});

function CataloguePdfDocument({
  title,
  products,
}: {
  title: string;
  products: PdfProductRow[];
}) {
  const generatedDate = new Date().toISOString().slice(0, 10);
  return (
    <Document title={`Zencell Healthcare - ${title}`}>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.brand}>Zencell Healthcare</Text>
          <Text style={styles.subtitle}>{title} — Published Product List</Text>
          <Text style={styles.meta}>
            {`${SITE_URL}  |  WhatsApp / Call: ${DEFAULT_PUBLIC_PHONE_DISPLAY}  |  Generated: ${generatedDate}`}
          </Text>
        </View>

        <View style={styles.tableHeader}>
          <Text style={styles.colCode}>Code</Text>
          <Text style={styles.colName}>Product Name</Text>
          <Text style={styles.colComp}>Composition</Text>
          <Text style={styles.colForm}>Form / Strength</Text>
        </View>

        {products.length === 0 ? (
          <Text style={styles.empty}>
            No published products are currently available in this list. Contact our team for the latest approved range.
          </Text>
        ) : (
          products.map((p, idx) => {
            const pharm = extractPharmacopoeia(p.name, p.composition);
            const formLine = [p.dosage_form, p.strength, pharm].filter(Boolean).join(" · ");
            return (
              <View
                key={`${p.code || p.name}-${idx}`}
                wrap={false}
                style={idx % 2 === 1 ? [styles.row, styles.rowAlt] : styles.row}
              >
                <Text style={styles.colCode}>{p.code || "—"}</Text>
                <View style={styles.colName}>
                  <Text>{p.name}</Text>
                  {p.veterinary ? <Text style={styles.badge}>For Veterinary Use Only</Text> : null}
                  {p.exportOnly ? <Text style={styles.badge}>For Export Only</Text> : null}
                </View>
                <Text style={styles.colComp}>{p.composition || "—"}</Text>
                <Text style={styles.colForm}>{formLine || "—"}</Text>
              </View>
            );
          })
        )}

        <View style={styles.footer} fixed>
          <Text>
            For B2B enquiry purposes only. Final pack design, availability, and applicable regulatory documentation are confirmed at order. No medical claims or pricing included.
          </Text>
        </View>
      </Page>
    </Document>
  );
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const categorySlug = (searchParams.get("category") || "").trim().toLowerCase();
  const cat = categorySlug ? CATALOGUE_CATEGORY_MAP.get(categorySlug) : undefined;

  if (categorySlug && !cat) {
    return NextResponse.json({ error: "Unknown category" }, { status: 404 });
  }

  let products: PdfProductRow[] = [];
  try {
    products = await prismadb.crm_Products.findMany({
      where: {
        deletedAt: null,
        status: "ACTIVE",
        show_on_website: true,
        slug: { not: null },
        ...(cat ? { category_slug: cat.slug } : {}),
      },
      orderBy: [{ featuredRank: { sort: "asc", nulls: "last" } }, { name: "asc" }],
      select: PUBLIC_PRODUCT_LIST_SELECT,
    });
  } catch (err) {
    console.error("[CATALOGUE_PDF_DB]", err);
    return NextResponse.json(
      { error: "Product list is temporarily unavailable. Please try again shortly." },
      { status: 503 }
    );
  }

  const title = cat ? cat.name : "All Categories";
  const filename = cat ? `zencell-${cat.slug}-product-list.pdf` : "zencell-published-product-list.pdf";

  const buffer = await renderToBuffer(
    <CataloguePdfDocument title={title} products={products} />
  );

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${filename}"`,
      "Cache-Control": "public, max-age=300",
    },
  });
}
