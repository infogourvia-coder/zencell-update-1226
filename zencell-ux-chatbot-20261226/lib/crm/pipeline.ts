import Decimal from "decimal.js";

export type PipelineStageDef = {
  code: string;
  label: string;
  sortOrder: number;
  requiresReason?: boolean;
  isTerminal?: boolean;
};

export const DEFAULT_PIPELINE_STAGES: PipelineStageDef[] = [
  { code: "NEW_INQUIRY", label: "New Inquiry", sortOrder: 10 },
  { code: "QUALIFIED_LEAD", label: "Qualified Lead", sortOrder: 20 },
  { code: "FOLLOW_UP", label: "Follow-up", sortOrder: 30 },
  { code: "QUOTATION", label: "Quotation", sortOrder: 40 },
  { code: "NEGOTIATION", label: "Negotiation", sortOrder: 50 },
  { code: "CONFIRMED_ORDER", label: "Confirmed Order", sortOrder: 60 },
  { code: "PRODUCTION", label: "Production", sortOrder: 70 },
  { code: "DISPATCH", label: "Dispatch", sortOrder: 80 },
  { code: "COMPLETED", label: "Completed", sortOrder: 90, isTerminal: true },
  { code: "LOST", label: "Lost", sortOrder: 100, requiresReason: true, isTerminal: true },
  { code: "CANCELLED", label: "Cancelled", sortOrder: 110, requiresReason: true, isTerminal: true },
];

export function isReasonRequiredForStage(stageCode: string): boolean {
  const norm = stageCode.trim().toUpperCase();
  return norm === "LOST" || norm === "CANCELLED";
}

export interface QuotationLineInput {
  productId?: string | null;
  description: string;
  quantity: string | number;
  unit?: string | null;
  unit_price: string | number;
  discount_pct?: string | number | null;
  tax_pct?: string | number | null;
}

export interface ComputedQuotationLine {
  productId: string | null;
  sort_order: number;
  description: string;
  quantity: Decimal;
  unit: string | null;
  unit_price: Decimal;
  discount_pct: Decimal;
  tax_pct: Decimal;
  line_subtotal: Decimal;
  line_tax: Decimal;
  line_total: Decimal;
}

export interface QuotationTotalsResult {
  lines: ComputedQuotationLine[];
  subtotal: Decimal;
  discount_total: Decimal;
  tax_total: Decimal;
  grand_total: Decimal;
}

/**
 * Exact Decimal calculation for quotation lines and totals.
 * Avoids IEEE-754 floating-point drift on money and taxes.
 */
export function computeQuotationTotals(lines: QuotationLineInput[]): QuotationTotalsResult {
  let subtotal = new Decimal(0);
  let discountTotal = new Decimal(0);
  let taxTotal = new Decimal(0);
  let grandTotal = new Decimal(0);

  const computed: ComputedQuotationLine[] = lines.map((line, idx) => {
    const qty = new Decimal(line.quantity || 0);
    const unitPrice = new Decimal(line.unit_price || 0);
    const discPct = new Decimal(line.discount_pct || 0);
    const taxPct = new Decimal(line.tax_pct || 0);

    const gross = qty.mul(unitPrice).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    const discount = gross.mul(discPct).div(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    const net = gross.minus(discount).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    const tax = net.mul(taxPct).div(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    const total = net.plus(tax).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

    subtotal = subtotal.plus(gross);
    discountTotal = discountTotal.plus(discount);
    taxTotal = taxTotal.plus(tax);
    grandTotal = grandTotal.plus(total);

    return {
      productId: line.productId || null,
      sort_order: idx,
      description: line.description.trim(),
      quantity: qty.toDecimalPlaces(3, Decimal.ROUND_HALF_UP),
      unit: line.unit?.trim() || null,
      unit_price: unitPrice.toDecimalPlaces(2, Decimal.ROUND_HALF_UP),
      discount_pct: discPct.toDecimalPlaces(2, Decimal.ROUND_HALF_UP),
      tax_pct: taxPct.toDecimalPlaces(2, Decimal.ROUND_HALF_UP),
      line_subtotal: net,
      line_tax: tax,
      line_total: total,
    };
  });

  return {
    lines: computed,
    subtotal: subtotal.toDecimalPlaces(2, Decimal.ROUND_HALF_UP),
    discount_total: discountTotal.toDecimalPlaces(2, Decimal.ROUND_HALF_UP),
    tax_total: taxTotal.toDecimalPlaces(2, Decimal.ROUND_HALF_UP),
    grand_total: grandTotal.toDecimalPlaces(2, Decimal.ROUND_HALF_UP),
  };
}
