"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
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
function iOrNull(v: FormDataEntryValue | null): number | null {
  const x = parseInt(String(v ?? ""), 10);
  return isNaN(x) ? null : x;
}

export async function createCustomer(formData: FormData) {
  const name = s(formData.get("name"));
  if (!name) throw new Error("Name is required");
  const c = await db.customer.create({
    data: {
      name,
      type: s(formData.get("type")) ?? "individual",
      phone: s(formData.get("phone")),
      email: s(formData.get("email")),
      address: s(formData.get("address")),
      creditLimit: n(formData.get("creditLimit")),
      priceLevel: s(formData.get("priceLevel")) ?? "retailPrice",
      notes: s(formData.get("notes")),
    },
  });
  await logAudit({ action: "CREATE_CUSTOMER", entity: "customer", entityId: c.id, detail: name });
  revalidatePath("/customers");
  redirect(`/customers/${c.id}`);
}

export async function updateCustomer(id: string, formData: FormData) {
  const name = s(formData.get("name"));
  if (!name) throw new Error("Name is required");
  await db.customer.update({
    where: { id },
    data: {
      name,
      type: s(formData.get("type")) ?? "individual",
      phone: s(formData.get("phone")),
      email: s(formData.get("email")),
      address: s(formData.get("address")),
      creditLimit: n(formData.get("creditLimit")),
      priceLevel: s(formData.get("priceLevel")) ?? "retailPrice",
      notes: s(formData.get("notes")),
    },
  });
  revalidatePath(`/customers/${id}`);
  revalidatePath("/customers");
  redirect(`/customers/${id}`);
}

export async function addVehicle(customerId: string, formData: FormData) {
  const plateNo = s(formData.get("plateNo"));
  if (!plateNo) throw new Error("Plate number required");
  await db.vehicle.create({
    data: {
      customerId,
      plateNo,
      vin: s(formData.get("vin")),
      make: s(formData.get("make")),
      model: s(formData.get("model")),
      year: iOrNull(formData.get("year")),
      mileage: iOrNull(formData.get("mileage")),
    },
  });
  revalidatePath(`/customers/${customerId}`);
}

/** Record a payment against a customer's outstanding credit balance. */
export async function settleCredit(customerId: string, formData: FormData) {
  const amount = round2(n(formData.get("amount")));
  if (amount <= 0) return;
  await db.customer.update({
    where: { id: customerId },
    data: { balance: { decrement: amount } },
  });
  await logAudit({ action: "CREDIT_PAYMENT", entity: "customer", entityId: customerId, detail: `Received ${amount}` });
  revalidatePath(`/customers/${customerId}`);
  revalidatePath("/");
}
