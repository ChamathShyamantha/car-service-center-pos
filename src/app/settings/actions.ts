"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { saveSettings } from "@/lib/settings";
import { logAudit } from "@/lib/audit";

function s(v: FormDataEntryValue | null): string {
  return String(v ?? "").trim();
}

export async function updateStoreSettings(formData: FormData) {
  await saveSettings({
    storeName: s(formData.get("storeName")),
    address: s(formData.get("address")),
    phone: s(formData.get("phone")),
    currency: s(formData.get("currency")),
    locale: s(formData.get("locale")),
    taxLabel: s(formData.get("taxLabel")),
    defaultTaxRate: parseFloat(s(formData.get("defaultTaxRate"))) || 0,
    defaultLaborRate: parseFloat(s(formData.get("defaultLaborRate"))) || 0,
    receiptFooter: s(formData.get("receiptFooter")),
  });
  await logAudit({ action: "UPDATE_SETTINGS", entity: "settings" });
  revalidatePath("/settings");
  revalidatePath("/", "layout");
}

export async function createEmployee(formData: FormData) {
  const name = s(formData.get("name"));
  if (!name) throw new Error("Name required");
  await db.employee.create({
    data: {
      name,
      role: s(formData.get("role")) || "Cashier",
      phone: s(formData.get("phone")) || null,
      pin: s(formData.get("pin")) || null,
      commissionRate: parseFloat(s(formData.get("commissionRate"))) || 0,
    },
  });
  revalidatePath("/settings/employees");
  redirect("/settings/employees");
}

export async function toggleEmployee(id: string, active: boolean) {
  await db.employee.update({ where: { id }, data: { active } });
  revalidatePath("/settings/employees");
}

export async function createCategory(formData: FormData) {
  const name = s(formData.get("name"));
  const prefix = (s(formData.get("prefix")) || "GEN").toUpperCase().slice(0, 4);
  if (!name) return;
  await db.category.create({ data: { name, prefix } });
  revalidatePath("/settings");
  revalidatePath("/inventory");
}

export async function createService(formData: FormData) {
  const name = s(formData.get("name"));
  if (!name) return;
  await db.service.create({
    data: {
      name,
      flatRate: parseFloat(s(formData.get("flatRate"))) || 0,
      estHours: parseFloat(s(formData.get("estHours"))) || 0,
    },
  });
  revalidatePath("/settings");
}
