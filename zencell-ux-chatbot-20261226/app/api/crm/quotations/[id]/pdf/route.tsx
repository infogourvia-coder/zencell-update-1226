import React from "react";
import path from "path";
import fs from "fs";
import { NextResponse } from "next/server";
import { Document, Image, Page, Text, View, StyleSheet, renderToBuffer } from "@react-pdf/renderer";
import { prismadb } from "@/lib/prisma";
import { requirePermission, AuthenticationError, AuthorizationError } from "@/lib/authz";
import { serializeDecimals } from "@/lib/serialize-decimals";

const logoPath = path.join(process.cwd(), "public", "zencell-logo.png");
const hasLogo = fs.existsSync(logoPath);

const styles = StyleSheet.create({
  page: { padding: 32, fontSize: 10, color: "#0f172a" },
  header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 20, borderBottomWidth: 1, borderBottomColor: "#cbd5e1", paddingBottom: 10 },
  brand: { fontSize: 16, fontWeight: "bold", color: "#0B1F3A" },
  meta: { textAlign: "right", fontSize: 9, color: "#475569" },
  section: { marginBottom: 14 },
  label: { fontSize: 8, color: "#64748b", textTransform: "uppercase", marginBottom: 2 },
  tableHeader: { flexDirection: "row", backgroundColor: "#f1f5f9", padding: 6, fontWeight: "bold", borderBottomWidth: 1, borderBottomColor: "#cbd5e1" },
  tableRow: { flexDirection: "row", padding: 6, borderBottomWidth: 0.5, borderBottomColor: "#e2e8f0" },
  colDesc: { width: "42%" },
  colQty: { width: "13%", textAlign: "right" },
  colPrice: { width: "15%", textAlign: "right" },
  colTax: { width: "12%", textAlign: "right" },
  colTotal: { width: "18%", textAlign: "right" },
  totals: { marginTop: 12, marginLeft: "58%", gap: 3 },
  totalRow: { flexDirection: "row", justifyContent: "space-between" },
  grandTotal: { flexDirection: "row", justifyContent: "space-between", fontWeight: "bold", fontSize: 11, borderTopWidth: 1, borderTopColor: "#0B1F3A", paddingTop: 4, marginTop: 4 },
});

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requirePermission("quotations", "view");
  } catch (e) {
    if (e instanceof AuthenticationError) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (e instanceof AuthorizationError) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    throw e;
  }

  const { id } = await params;
  const raw = await prismadb.crm_Quotations.findUnique({
    where: { id },
    include: {
      account: { select: { name: true, billing_city: true, billing_state: true, gstin: true } },
      lines: { orderBy: { sort_order: "asc" } },
    },
  });

  if (!raw) {
    return NextResponse.json({ error: "Quotation not found" }, { status: 404 });
  }

  const q = serializeDecimals(raw) as any;
  const cur = q.currency || "INR";

  const doc = (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            {hasLogo ? (
              // eslint-disable-next-line jsx-a11y/alt-text
              <Image src={logoPath} style={{ width: 96, height: 36, objectFit: "contain" }} />
            ) : null}
            <View>
              <Text style={styles.brand}>Zencell Healthcare</Text>
              <Text style={{ fontSize: 9, color: "#475569", marginTop: 2 }}>QUOTATION</Text>
            </View>
          </View>
          <View style={styles.meta}>
            <Text>Number: {q.quotation_number}</Text>
            <Text>Revision: {q.revision_number}</Text>
            <Text>Status: {q.status}</Text>
            {q.valid_until ? (
              <Text>Valid until: {new Date(q.valid_until).toISOString().slice(0, 10)}</Text>
            ) : null}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Prepared for</Text>
          <Text>{q.account?.name || "Customer"}</Text>
          {q.account?.billing_city || q.account?.billing_state ? (
            <Text style={{ color: "#475569" }}>
              {[q.account.billing_city, q.account.billing_state].filter(Boolean).join(", ")}
            </Text>
          ) : null}
          {q.account?.gstin ? <Text style={{ color: "#475569" }}>GSTIN: {q.account.gstin}</Text> : null}
        </View>

        <View style={styles.section}>
          <View style={styles.tableHeader}>
            <Text style={styles.colDesc}>Description</Text>
            <Text style={styles.colQty}>Qty</Text>
            <Text style={styles.colPrice}>Unit Price</Text>
            <Text style={styles.colTax}>Tax %</Text>
            <Text style={styles.colTotal}>Total ({cur})</Text>
          </View>
          {(q.lines || []).map((line: any) => (
            <View key={line.id} style={styles.tableRow}>
              <Text style={styles.colDesc}>{line.description}</Text>
              <Text style={styles.colQty}>{`${line.quantity}${line.unit ? ` ${line.unit}` : ""}`}</Text>
              <Text style={styles.colPrice}>{Number(line.unit_price).toFixed(2)}</Text>
              <Text style={styles.colTax}>{Number(line.tax_pct).toFixed(2)}%</Text>
              <Text style={styles.colTotal}>{Number(line.line_total).toFixed(2)}</Text>
            </View>
          ))}
        </View>

        <View style={styles.totals}>
          <View style={styles.totalRow}>
            <Text>Subtotal</Text>
            <Text>{`${cur} ${Number(q.subtotal).toFixed(2)}`}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text>Discount</Text>
            <Text>{`${cur} ${Number(q.discount_total).toFixed(2)}`}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text>Tax</Text>
            <Text>{`${cur} ${Number(q.tax_total).toFixed(2)}`}</Text>
          </View>
          <View style={styles.grandTotal}>
            <Text>Grand Total</Text>
            <Text>{`${cur} ${Number(q.grand_total).toFixed(2)}`}</Text>
          </View>
        </View>

        {q.terms ? (
          <View style={[styles.section, { marginTop: 20 }]}>
            <Text style={styles.label}>Terms & Conditions</Text>
            <Text style={{ color: "#334155" }}>{q.terms}</Text>
          </View>
        ) : null}

        {q.notes ? (
          <View style={styles.section}>
            <Text style={styles.label}>Notes</Text>
            <Text style={{ color: "#334155" }}>{q.notes}</Text>
          </View>
        ) : null}
      </Page>
    </Document>
  );

  const pdfBuffer = await renderToBuffer(doc);
  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${q.quotation_number}-R${q.revision_number}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
