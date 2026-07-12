import { db } from "./db";
import { startOfToday, startOfMonth, lastNDays, daysAgo } from "./dates";

export async function getDashboard() {
  const today = startOfToday();
  const monthStart = startOfMonth();

  const [
    todayInvoices,
    monthItems,
    openJobs,
    lowStock,
    receivables,
    payables,
    monthLaborByMech,
    deadStockCount,
  ] = await Promise.all([
    // Today's sales (exclude returns from the count of sales; net them in total)
    db.salesInvoice.findMany({
      where: { createdAt: { gte: today }, type: { in: ["sale", "job"] } },
      select: { total: true },
    }),
    // Month invoice items for top products / services
    db.invoiceItem.findMany({
      where: { invoice: { createdAt: { gte: monthStart }, type: { in: ["sale", "job"] } } },
      select: {
        kind: true,
        description: true,
        productId: true,
        serviceId: true,
        qty: true,
        lineTotal: true,
      },
    }),
    db.jobCard.findMany({
      where: { status: { not: "Delivered" } },
      select: { status: true },
    }),
    db.product.findMany({
      where: { active: true },
      select: { id: true, itemCode: true, name: true, qtyOnHand: true, reorderLevel: true },
    }),
    db.customer.aggregate({ _sum: { balance: true }, where: { balance: { gt: 0 } } }),
    db.supplier.aggregate({ _sum: { balance: true }, where: { balance: { gt: 0 } } }),
    db.jobLabor.groupBy({
      by: ["mechanicId"],
      where: { jobCard: { createdAt: { gte: monthStart } } },
      _sum: { amount: true },
      _count: { _all: true },
    }),
    db.product.count({
      where: { active: true, qtyOnHand: { gt: 0 }, updatedAt: { lt: daysAgo(90) } },
    }),
  ]);

  // Today KPIs
  const todaySales = todayInvoices.reduce((s, i) => s + i.total, 0);
  const invoiceCount = todayInvoices.length;
  const avgBill = invoiceCount ? todaySales / invoiceCount : 0;

  // Top products & services (month)
  const productAgg = new Map<string, { name: string; qty: number; revenue: number }>();
  const serviceAgg = new Map<string, { name: string; count: number; revenue: number }>();
  for (const it of monthItems) {
    if (it.kind === "part" && it.productId) {
      const cur = productAgg.get(it.productId) ?? { name: it.description, qty: 0, revenue: 0 };
      cur.qty += it.qty;
      cur.revenue += it.lineTotal;
      productAgg.set(it.productId, cur);
    } else if (it.kind !== "part") {
      const key = it.serviceId ?? it.description;
      const cur = serviceAgg.get(key) ?? { name: it.description, count: 0, revenue: 0 };
      cur.count += it.qty;
      cur.revenue += it.lineTotal;
      serviceAgg.set(key, cur);
    }
  }
  const topByRevenue = [...productAgg.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 6);
  const topByQty = [...productAgg.values()].sort((a, b) => b.qty - a.qty).slice(0, 6);
  const topServices = [...serviceAgg.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5);

  // Open job status breakdown
  const jobStatus = new Map<string, number>();
  for (const j of openJobs) jobStatus.set(j.status, (jobStatus.get(j.status) ?? 0) + 1);

  // Low stock
  const lowStockItems = lowStock
    .filter((p) => p.qtyOnHand <= p.reorderLevel)
    .sort((a, b) => a.qtyOnHand - a.reorderLevel - (b.qtyOnHand - b.reorderLevel));

  // Sales trend last 30 days
  const buckets = lastNDays(30);
  const trendRows = await db.salesInvoice.findMany({
    where: { createdAt: { gte: buckets[0].start }, type: { in: ["sale", "job"] } },
    select: { total: true, createdAt: true },
  });
  const trend = buckets.map((b) => ({
    label: b.label,
    value: trendRows
      .filter((r) => r.createdAt >= b.start && r.createdAt < b.end)
      .reduce((s, r) => s + r.total, 0),
  }));

  // Mechanic performance
  const mechIds = monthLaborByMech.map((m) => m.mechanicId).filter(Boolean) as string[];
  const mechs = await db.employee.findMany({ where: { id: { in: mechIds } }, select: { id: true, name: true } });
  const mechName = Object.fromEntries(mechs.map((m) => [m.id, m.name]));
  const mechanicPerf = monthLaborByMech
    .filter((m) => m.mechanicId)
    .map((m) => ({
      name: mechName[m.mechanicId!] ?? "Unknown",
      revenue: m._sum.amount ?? 0,
      jobs: m._count._all,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  return {
    todaySales,
    invoiceCount,
    avgBill,
    openJobsTotal: openJobs.length,
    jobStatus: [...jobStatus.entries()],
    lowStockItems,
    lowStockCount: lowStockItems.length,
    deadStockCount,
    receivables: receivables._sum.balance ?? 0,
    payables: payables._sum.balance ?? 0,
    topByRevenue,
    topByQty,
    topServices,
    trend,
    mechanicPerf,
  };
}
