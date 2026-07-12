import { db } from "./db";

export type StoreSettings = {
  storeName: string;
  address: string;
  phone: string;
  currency: string;
  locale: string;
  taxLabel: string;
  defaultTaxRate: number;
  defaultLaborRate: number;
  receiptFooter: string;
};

const DEFAULTS: StoreSettings = {
  storeName: "AutoParts & Service Center",
  address: "123 Workshop Road, Motor City",
  phone: "+1 555 0100",
  currency: "LKR",
  locale: "en-LK",
  taxLabel: "VAT",
  defaultTaxRate: 0,
  defaultLaborRate: 1500,
  receiptFooter: "Thank you for your business! Parts warranty as per manufacturer terms.",
};

export async function getSettings(): Promise<StoreSettings> {
  const rows = await db.setting.findMany();
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    storeName: map.storeName ?? DEFAULTS.storeName,
    address: map.address ?? DEFAULTS.address,
    phone: map.phone ?? DEFAULTS.phone,
    currency: map.currency ?? DEFAULTS.currency,
    locale: map.locale ?? DEFAULTS.locale,
    taxLabel: map.taxLabel ?? DEFAULTS.taxLabel,
    defaultTaxRate: Number(map.defaultTaxRate ?? DEFAULTS.defaultTaxRate),
    defaultLaborRate: Number(map.defaultLaborRate ?? DEFAULTS.defaultLaborRate),
    receiptFooter: map.receiptFooter ?? DEFAULTS.receiptFooter,
  };
}

export async function saveSettings(values: Partial<StoreSettings>) {
  const entries = Object.entries(values);
  await db.$transaction(
    entries.map(([key, value]) =>
      db.setting.upsert({
        where: { key },
        create: { key, value: String(value) },
        update: { value: String(value) },
      }),
    ),
  );
}

export { DEFAULTS as DEFAULT_SETTINGS };
