import { db } from "./db";

export async function getSalesReport(from: Date, to: Date) {
  const invoices = await db.salesInvoice.findMany({
    where: { createdAt: { gte: from, lt: to } },
    include: { items: true, payments: true, cashier: true, customer: true },
    orderBy: { createdAt: "desc" },
  });

  const sales = invoices.filter((i) => i.type !== "return");
  const returns = invoices.filter((i) => i.type === "return");

  const grossSales = sales.reduce((s, i) => s + i.total, 0);
  const refunds = returns.reduce((s, i) => s + i.total, 0);
  const netSales = grossSales - refunds;
  const taxCollected = sales.reduce((s, i) => s + i.tax, 0) - returns.reduce((s, i) => s + i.tax, 0);
  const discountsGiven = sales.reduce((s, i) => s + i.discount, 0);

  // By payment method
  const byMethod = new Map<string, number>();
  for (const inv of sales) for (const p of inv.payments) byMethod.set(p.method, (byMethod.get(p.method) ?? 0) + p.amount);
  for (const inv of returns) for (const p of inv.payments) byMethod.set(p.method, (byMethod.get(p.method) ?? 0) - p.amount);

  // By cashier
  const byCashier = new Map<string, { name: string; total: number; count: number }>();
  for (const inv of sales) {
    const key = inv.cashierId ?? "none";
    const cur = byCashier.get(key) ?? { name: inv.cashier?.name ?? "Unassigned", total: 0, count: 0 };
    cur.total += inv.total;
    cur.count += 1;
    byCashier.set(key, cur);
  }

  // Parts vs service revenue split & COGS/profit
  let partsRevenue = 0;
  let serviceRevenue = 0;
  const productIds = new Set<string>();
  for (const inv of sales) for (const it of inv.items) {
    if (it.kind === "part") { partsRevenue += it.lineTotal; if (it.productId) productIds.add(it.productId); }
    else serviceRevenue += it.lineTotal;
  }

  // COGS from product cost prices
  const costMap = new Map<string, number>();
  if (productIds.size) {
    const prods = await db.product.findMany({ where: { id: { in: [...productIds] } }, select: { id: true, costPrice: true } });
    for (const p of prods) costMap.set(p.id, p.costPrice);
  }
  let cogs = 0;
  for (const inv of sales) for (const it of inv.items) {
    if (it.kind === "part" && it.productId) cogs += (costMap.get(it.productId) ?? 0) * it.qty;
  }
  const grossProfit = partsRevenue + serviceRevenue - cogs;

  return {
    invoiceCount: sales.length,
    returnCount: returns.length,
    grossSales,
    refunds,
    netSales,
    taxCollected,
    discountsGiven,
    avgBill: sales.length ? grossSales / sales.length : 0,
    byMethod: [...byMethod.entries()],
    byCashier: [...byCashier.values()].sort((a, b) => b.total - a.total),
    partsRevenue,
    serviceRevenue,
    cogs,
    grossProfit,
    margin: partsRevenue + serviceRevenue > 0 ? (grossProfit / (partsRevenue + serviceRevenue)) * 100 : 0,
    invoices: sales.slice(0, 50),
  };
}

export async function getSalesByCategory(from: Date, to: Date) {
  const items = await db.invoiceItem.findMany({
    where: { kind: "part", invoice: { createdAt: { gte: from, lt: to }, type: { in: ["sale", "job"] } }, productId: { not: null } },
    include: { product: { include: { category: true } } },
  });
  const byCat = new Map<string, { name: string; qty: number; revenue: number }>();
  for (const it of items) {
    const cat = it.product?.category?.name ?? "Uncategorised";
    const cur = byCat.get(cat) ?? { name: cat, qty: 0, revenue: 0 };
    cur.qty += it.qty;
    cur.revenue += it.lineTotal;
    byCat.set(cat, cur);
  }
  return [...byCat.values()].sort((a, b) => b.revenue - a.revenue);
}

export async function getInventoryValuation() {
  const products = await db.product.findMany({ where: { active: true }, select: { qtyOnHand: true, costPrice: true, retailPrice: true } });
  const atCost = products.reduce((s, p) => s + p.qtyOnHand * p.costPrice, 0);
  const atRetail = products.reduce((s, p) => s + p.qtyOnHand * p.retailPrice, 0);
  const units = products.reduce((s, p) => s + p.qtyOnHand, 0);
  return { atCost, atRetail, units, skus: products.length, potentialProfit: atRetail - atCost };
}

export async function getAging() {
  const customers = await db.customer.findMany({ where: { balance: { gt: 0 } }, select: { id: true, name: true, balance: true }, orderBy: { balance: "desc" } });
  const total = customers.reduce((s, c) => s + c.balance, 0);
  return { customers, total };
}
