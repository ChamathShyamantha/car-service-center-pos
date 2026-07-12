export type PosLine = {
  productId: string;
  itemCode: string;
  description: string;
  qty: number;
  unitPrice: number;
  discount: number; // absolute per-line
  taxRate: number;
  isCore?: boolean;
  coreCharge?: number;
};

export type PosPayment = { method: string; amount: number };

export type CheckoutPayload = {
  lines: PosLine[];
  billDiscount: number;
  customerId: string | null;
  cashierId: string | null;
  priceLevel: string;
  payments: PosPayment[];
  note?: string;
};
