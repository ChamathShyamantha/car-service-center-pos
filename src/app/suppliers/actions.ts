"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { nextNumber } from "@/lib/numbering";
import { moveStock } from "@/lib/stock";
import { round2 } from "@/lib/format";
import { logAudit } from "@/lib/audit";

function s(v: FormDataEntryValue | null): string | null {
  const x = String(v ?? "").trim();
  return x === "" ? null : x;
}
function n(v: FormDataEntryValue | null): number {
  const x = parseFloat(String(v ?? ""));
  return isNaN(x) ? 0 : x;
}

export async function createSupplier(formData: FormData) {
  const name = s(formData.get("name"));
  if (!name) throw new Error("Name required");
  const sup = await db.supplier.create({
    data: {
      name,
      phone: s(formData.get("phone")),
      email: s(formData.get("email")),
      address: s(formData.get("address")),
      paymentTerms: s(formData.get("paymentTerms")),
    },
  });
  revalidatePath("/suppliers");
  redirect(`/suppliers/${sup.id}`);
}

export async function updateSupplier(id: string, formData: FormData) {
  await db.supplier.update({
    where: { id },
    data: {
      name: s(formData.get("name")) ?? "",
      phone: s(formData.get("phone")),
      email: s(formData.get("email")),
      address: s(formData.get("address")),
      paymentTerms: s(formData.get("paymentTerms")),
    },
  });
  revalidatePath(`/suppliers/${id}`);
  redirect(`/suppliers/${id}`);
}

type POLineInput = { productId: string; qty: number; costPrice: number };

export async function createPurchaseOrder(payload: {
  supplierId: string;
  note?: string;
  lines: POLineInput[];
}): Promise<{ ok: boolean; poId?: string; error?: string }> {
  const lines = payload.lines.filter((l) => l.productId && l.qty > 0);
  if (!lines.length) return { ok: false, error: "Add at least one line." };
  try {
    const total = round2(lines.reduce((s, l) => s + l.qty * l.costPrice, 0));
    const poId = await db.$transaction(async (tx) => {
      const poNo = await nextNumber(tx, "po");
      const po = await tx.purchaseOrder.create({
        data: {
          poNo,
          supplierId: payload.supplierId,
          status: "sent",
          note: payload.note,
          total,
          items: { create: lines.map((l) => ({ productId: l.productId, qty: l.qty, costPrice: l.costPrice })) },
        },
      });
      return po.id;
    });
    await logAudit({ action: "CREATE_PO", entity: "po", entityId: poId });
    revalidatePath(`/suppliers/${payload.supplierId}`);
    return { ok: true, poId };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? "Failed" };
  }
}

/** Goods received note: increment stock, update cost, add to supplier payable. */
export async function receivePurchaseOrder(poId: string) {
  await db.$transaction(async (tx) => {
    const po = await tx.purchaseOrder.findUnique({ where: { id: poId }, include: { items: true } });
    if (!po || po.status === "received") return;
    for (const it of po.items) {
      await moveStock(tx, { productId: it.productId, type: "in", qty: it.qty, refType: "po", refId: po.id, note: `GRN ${po.poNo}` });
      await tx.product.update({ where: { id: it.productId }, data: { costPrice: it.costPrice } });
      await tx.purchaseOrderItem.update({ where: { id: it.id }, data: { qtyReceived: it.qty } });
    }
    await tx.purchaseOrder.update({ where: { id: po.id }, data: { status: "received", receivedAt: new Date() } });
    await tx.supplier.update({ where: { id: po.supplierId }, data: { balance: { increment: po.total } } });
  });
  await logAudit({ action: "RECEIVE_PO", entity: "po", entityId: poId });
  revalidatePath("/suppliers");
  revalidatePath("/inventory");
}

export async function settlePayable(supplierId: string, formData: FormData) {
  const amount = round2(n(formData.get("amount")));
  if (amount <= 0) return;
  await db.supplier.update({ where: { id: supplierId }, data: { balance: { decrement: amount } } });
  await logAudit({ action: "SUPPLIER_PAYMENT", entity: "supplier", entityId: supplierId, detail: `Paid ${amount}` });
  revalidatePath(`/suppliers/${supplierId}`);
}
