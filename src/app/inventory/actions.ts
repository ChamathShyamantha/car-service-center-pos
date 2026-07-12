"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { moveStock } from "@/lib/stock";
import { logAudit } from "@/lib/audit";

/** Auto-generate the next item code for a category, e.g. BRK-0001. */
export async function generateItemCode(categoryId: string): Promise<string> {
  const cat = await db.category.findUnique({ where: { id: categoryId } });
  const prefix = cat?.prefix ?? "GEN";
  const existing = await db.product.findMany({
    where: { itemCode: { startsWith: `${prefix}-` } },
    select: { itemCode: true },
  });
  let max = 0;
  for (const p of existing) {
    const n = parseInt(p.itemCode.split("-")[1] ?? "0", 10);
    if (!isNaN(n) && n > max) max = n;
  }
  return `${prefix}-${String(max + 1).padStart(4, "0")}`;
}

function n(v: FormDataEntryValue | null, def = 0): number {
  const x = parseFloat(String(v ?? ""));
  return isNaN(x) ? def : x;
}
function i(v: FormDataEntryValue | null, def = 0): number {
  const x = parseInt(String(v ?? ""), 10);
  return isNaN(x) ? def : x;
}
function s(v: FormDataEntryValue | null): string | null {
  const x = String(v ?? "").trim();
  return x === "" ? null : x;
}

export async function createProduct(formData: FormData) {
  const categoryId = s(formData.get("categoryId"));
  let itemCode = s(formData.get("itemCode"));
  if (!itemCode && categoryId) itemCode = await generateItemCode(categoryId);
  if (!itemCode) itemCode = `GEN-${Date.now().toString().slice(-6)}`;

  const name = s(formData.get("name"));
  if (!name) throw new Error("Name is required");

  const openingQty = i(formData.get("qtyOnHand"));

  const product = await db.product.create({
    data: {
      itemCode,
      name,
      partNo: s(formData.get("partNo")),
      oemNumbers: s(formData.get("oemNumbers")),
      brand: s(formData.get("brand")),
      categoryId,
      compatibility: s(formData.get("compatibility")),
      binLocation: s(formData.get("binLocation")),
      costPrice: n(formData.get("costPrice")),
      retailPrice: n(formData.get("retailPrice")),
      wholesalePrice: n(formData.get("wholesalePrice")),
      tradePrice: n(formData.get("tradePrice")),
      taxRate: n(formData.get("taxRate")),
      reorderLevel: i(formData.get("reorderLevel")),
      qtyOnHand: openingQty,
      isCore: formData.get("isCore") === "on",
      coreCharge: n(formData.get("coreCharge")),
    },
  });

  if (openingQty > 0) {
    await db.stockMovement.create({
      data: { productId: product.id, type: "in", qty: openingQty, balance: openingQty, refType: "opening", note: "Opening stock" },
    });
  }
  await logAudit({ action: "CREATE_PRODUCT", entity: "product", entityId: product.id, detail: `${itemCode} ${name}` });

  revalidatePath("/inventory");
  redirect(`/inventory/${product.id}`);
}

export async function updateProduct(id: string, formData: FormData) {
  const name = s(formData.get("name"));
  if (!name) throw new Error("Name is required");
  await db.product.update({
    where: { id },
    data: {
      name,
      partNo: s(formData.get("partNo")),
      oemNumbers: s(formData.get("oemNumbers")),
      brand: s(formData.get("brand")),
      categoryId: s(formData.get("categoryId")),
      compatibility: s(formData.get("compatibility")),
      binLocation: s(formData.get("binLocation")),
      costPrice: n(formData.get("costPrice")),
      retailPrice: n(formData.get("retailPrice")),
      wholesalePrice: n(formData.get("wholesalePrice")),
      tradePrice: n(formData.get("tradePrice")),
      taxRate: n(formData.get("taxRate")),
      reorderLevel: i(formData.get("reorderLevel")),
      isCore: formData.get("isCore") === "on",
      coreCharge: n(formData.get("coreCharge")),
      active: formData.get("active") !== "off",
    },
  });
  await logAudit({ action: "UPDATE_PRODUCT", entity: "product", entityId: id, detail: name });
  revalidatePath("/inventory");
  revalidatePath(`/inventory/${id}`);
  redirect(`/inventory/${id}`);
}

export async function adjustStock(id: string, formData: FormData) {
  const delta = i(formData.get("delta"));
  const reason = s(formData.get("reason")) ?? "Manual adjustment";
  if (delta === 0) return;
  await db.$transaction(async (tx) => {
    await moveStock(tx, {
      productId: id,
      type: "adjust",
      qty: delta,
      refType: "adjustment",
      note: reason,
    });
  });
  await logAudit({ action: "STOCK_ADJUST", entity: "product", entityId: id, detail: `${delta > 0 ? "+" : ""}${delta} — ${reason}` });
  revalidatePath("/inventory");
  revalidatePath(`/inventory/${id}`);
}

export async function createCategory(formData: FormData) {
  const name = s(formData.get("name"));
  const prefix = (s(formData.get("prefix")) ?? "GEN").toUpperCase().slice(0, 4);
  if (!name) throw new Error("Category name required");
  await db.category.create({ data: { name, prefix } });
  revalidatePath("/inventory");
}
