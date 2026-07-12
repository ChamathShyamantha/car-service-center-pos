"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { nextNumber } from "@/lib/numbering";
import { moveStock } from "@/lib/stock";
import { computeTotals, type CartLine } from "@/lib/pricing";
import { round2 } from "@/lib/format";
import { logAudit } from "@/lib/audit";
import type { CheckoutPayload } from "./types";

export async function checkoutSale(
  payload: CheckoutPayload,
): Promise<{ ok: boolean; invoiceId?: string; error?: string }> {
  if (!payload.lines.length) return { ok: false, error: "Cart is empty" };

  const cartLines: CartLine[] = payload.lines.map((l) => ({
    kind: "part",
    productId: l.productId,
    description: l.description,
    qty: l.qty,
    unitPrice: l.unitPrice,
    discount: l.discount,
    taxRate: l.taxRate,
  }));
  const totals = computeTotals(cartLines, payload.billDiscount);
  const paidAmount = round2(payload.payments.reduce((s, p) => s + p.amount, 0));

  const onAccount = paidAmount < totals.total - 0.001;
  if (onAccount && !payload.customerId) {
    return { ok: false, error: "Under-payment requires a customer account (walk-ins must pay in full)." };
  }
  const status = paidAmount >= totals.total - 0.001 ? "paid" : paidAmount > 0 ? "partial" : "unpaid";

  try {
    const invoiceId = await db.$transaction(async (tx) => {
      const invoiceNo = await nextNumber(tx, "invoice");

      const invoice = await tx.salesInvoice.create({
        data: {
          invoiceNo,
          type: "sale",
          status,
          customerId: payload.customerId,
          cashierId: payload.cashierId,
          subtotal: totals.subtotal,
          discount: totals.billDiscount,
          tax: totals.tax,
          total: totals.total,
          paidAmount,
          note: payload.note,
          items: {
            create: payload.lines.map((l) => ({
              kind: "part",
              productId: l.productId,
              description: l.description,
              qty: l.qty,
              unitPrice: l.unitPrice,
              discount: l.discount,
              taxRate: l.taxRate,
              lineTotal: round2(l.qty * l.unitPrice - l.discount),
            })),
          },
          payments: {
            create: payload.payments
              .filter((p) => p.amount > 0)
              .map((p) => ({ method: p.method, amount: round2(p.amount) })),
          },
        },
      });

      // Decrement stock for each part
      for (const l of payload.lines) {
        await moveStock(tx, {
          productId: l.productId,
          type: "out",
          qty: -Math.abs(l.qty),
          refType: "invoice",
          refId: invoice.id,
          note: `Sold on ${invoiceNo}`,
        });
      }

      // On-account balance increases customer's outstanding
      if (onAccount && payload.customerId) {
        const owed = round2(totals.total - paidAmount);
        await tx.customer.update({
          where: { id: payload.customerId },
          data: { balance: { increment: owed } },
        });
      }

      return invoice.id;
    });

    await logAudit({ action: "SALE", entity: "invoice", entityId: invoiceId, detail: `Total ${totals.total}` });
    revalidatePath("/");
    revalidatePath("/inventory");
    revalidatePath("/invoices");
    return { ok: true, invoiceId };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? "Checkout failed" };
  }
}

export async function processReturn(payload: {
  originalInvoiceId: string;
  reason: string;
  method: string;
  lines: { productId: string | null; description: string; qty: number; unitPrice: number; taxRate: number }[];
}): Promise<{ ok: boolean; invoiceId?: string; error?: string }> {
  const lines = payload.lines.filter((l) => l.qty > 0);
  if (!lines.length) return { ok: false, error: "Select at least one item to return." };

  try {
    const original = await db.salesInvoice.findUnique({ where: { id: payload.originalInvoiceId } });
    if (!original) return { ok: false, error: "Original invoice not found." };

    let subtotal = 0;
    let tax = 0;
    for (const l of lines) {
      const net = round2(l.qty * l.unitPrice);
      subtotal += net;
      tax += net * (l.taxRate / 100);
    }
    subtotal = round2(subtotal);
    tax = round2(tax);
    const total = round2(subtotal + tax);

    const invoiceId = await db.$transaction(async (tx) => {
      const invoiceNo = await nextNumber(tx, "return");
      const ret = await tx.salesInvoice.create({
        data: {
          invoiceNo,
          type: "return",
          status: "paid",
          customerId: original.customerId,
          cashierId: original.cashierId,
          originalInvoiceId: original.id,
          returnReason: payload.reason,
          subtotal,
          tax,
          total,
          paidAmount: total,
          items: {
            create: lines.map((l) => ({
              kind: "part",
              productId: l.productId,
              description: l.description,
              qty: l.qty,
              unitPrice: l.unitPrice,
              taxRate: l.taxRate,
              lineTotal: round2(l.qty * l.unitPrice),
            })),
          },
          payments: { create: { method: payload.method, amount: total } },
        },
      });

      // Restock returned parts
      for (const l of lines) {
        if (l.productId) {
          await moveStock(tx, {
            productId: l.productId,
            type: "in",
            qty: Math.abs(l.qty),
            refType: "return",
            refId: ret.id,
            note: `Returned on ${invoiceNo} (${payload.reason})`,
          });
        }
      }
      return ret.id;
    });

    await logAudit({ action: "REFUND", entity: "invoice", entityId: invoiceId, detail: `Against ${original.invoiceNo}: ${payload.reason}` });
    revalidatePath("/");
    revalidatePath("/inventory");
    revalidatePath("/invoices");
    return { ok: true, invoiceId };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? "Return failed" };
  }
}

export async function holdSale(ref: string, cartJson: string, customerId: string | null) {
  await db.heldSale.create({ data: { ref: ref || "Parked sale", cartJson, customerId } });
  revalidatePath("/pos");
}

export async function deleteHeld(id: string) {
  await db.heldSale.delete({ where: { id } });
  revalidatePath("/pos");
}
