import { round2 } from "./format";

export type CartLine = {
  kind: "part" | "service" | "labor";
  productId?: string;
  serviceId?: string;
  description: string;
  qty: number;
  unitPrice: number;
  discount: number; // absolute per-line discount
  taxRate: number; // percent
};

export type BillTotals = {
  subtotal: number; // sum of line nets before bill discount
  lineDiscount: number;
  billDiscount: number;
  taxableBase: number;
  tax: number;
  total: number;
};

/**
 * Compute invoice totals from cart lines + a bill-level discount.
 * Tax is applied per line (each line may have its own rate) on the
 * post-line-discount amount, then the bill discount is applied to the total.
 */
export function computeTotals(lines: CartLine[], billDiscount = 0): BillTotals {
  let subtotal = 0;
  let lineDiscount = 0;
  let tax = 0;

  for (const l of lines) {
    const gross = l.qty * l.unitPrice;
    const net = Math.max(0, gross - l.discount);
    subtotal += net;
    lineDiscount += l.discount;
    tax += net * (l.taxRate / 100);
  }

  subtotal = round2(subtotal);
  tax = round2(tax);
  const cappedBillDiscount = Math.min(billDiscount, subtotal);
  const total = round2(subtotal - cappedBillDiscount + tax);

  return {
    subtotal,
    lineDiscount: round2(lineDiscount),
    billDiscount: round2(cappedBillDiscount),
    taxableBase: subtotal,
    tax,
    total,
  };
}

export function lineTotal(l: CartLine): number {
  return round2(Math.max(0, l.qty * l.unitPrice - l.discount));
}
