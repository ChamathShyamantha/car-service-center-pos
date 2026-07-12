import { Suspense } from "react";
import Link from "next/link";
import { getSalesReport, getSalesByCategory, getInventoryValuation, getAging } from "@/lib/reports";
import { getSettings } from "@/lib/settings";
import { startOfToday, startOfMonth, daysAgo } from "@/lib/dates";
import { money, num, dateShort } from "@/lib/format";
import { PageHeader, StatCard, SectionCard, Badge } from "@/components/ui";
import { PrintButton } from "@/components/PrintButton";
import { PAYMENT_METHOD_LABELS } from "@/lib/constants";

export const dynamic = "force-dynamic";

const RANGES: Record<string, { label: string; from: () => Date }> = {
  today: { label: "Today", from: startOfToday },
  "7": { label: "Last 7 days", from: () => daysAgo(6) },
  "30": { label: "Last 30 days", from: () => daysAgo(29) },
  month: { label: "This month", from: startOfMonth },
};

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const { range = "30" } = await searchParams;
  const preset = RANGES[range] ?? RANGES["30"];
  const from = preset.from();
  const to = new Date();

  const [settings, report, byCategory, valuation, aging] = await Promise.all([
    getSettings(),
    getSalesReport(from, to),
    getSalesByCategory(from, to),
    getInventoryValuation(),
    getAging(),
  ]);

  const partsService = report.partsRevenue + report.serviceRevenue;
  const partsPct = partsService > 0 ? (report.partsRevenue / partsService) * 100 : 0;

  return (
    <div className="print-area">
      <PageHeader title="Reports" subtitle={`${preset.label} · ${dateShort(from)} – ${dateShort(to)}`}>
        <div className="no-print flex gap-1.5">
          {Object.entries(RANGES).map(([k, v]) => (
            <Link key={k} href={`/reports?range=${k}`} className={`rounded-full border px-3 py-1 text-xs font-medium ${range === k ? "border-primary bg-primary text-primary-fg" : "border-border bg-surface text-muted-fg hover:bg-muted"}`}>
              {v.label}
            </Link>
          ))}
        </div>
        <Suspense><PrintButton label="Print" /></Suspense>
      </PageHeader>

      {/* Headline KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Net Sales" value={money(report.netSales)} sub={`${num(report.invoiceCount)} invoices`} icon="Money" tone="success" />
        <StatCard label="Gross Profit" value={money(report.grossProfit)} sub={`${report.margin.toFixed(1)}% margin`} icon="TrendUp" tone="accent" />
        <StatCard label={`${settings.taxLabel} Collected`} value={money(report.taxCollected)} sub={`Discounts ${money(report.discountsGiven)}`} icon="Report" tone="info" />
        <StatCard label="Refunds" value={money(report.refunds)} sub={`${num(report.returnCount)} returns`} icon="Return" tone={report.refunds > 0 ? "warning" : "muted"} />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Daily Z-report style: payment methods */}
        <SectionCard title="Sales by Payment Method">
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Method</th><th className="text-right">Amount</th></tr></thead>
              <tbody>
                {report.byMethod.length === 0 && <tr><td colSpan={2} className="py-4 text-center text-muted-fg">No sales in range.</td></tr>}
                {report.byMethod.map(([m, amt]) => (
                  <tr key={m}><td>{PAYMENT_METHOD_LABELS[m] ?? m}</td><td className="tabular text-right font-medium">{money(amt)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>

        {/* By cashier */}
        <SectionCard title="Sales by Cashier">
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Cashier</th><th className="text-right">Invoices</th><th className="text-right">Total</th></tr></thead>
              <tbody>
                {report.byCashier.length === 0 && <tr><td colSpan={3} className="py-4 text-center text-muted-fg">No sales in range.</td></tr>}
                {report.byCashier.map((c, i) => (
                  <tr key={i}><td className="font-medium">{c.name}</td><td className="tabular text-right text-muted-fg">{c.count}</td><td className="tabular text-right font-medium">{money(c.total)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>

        {/* Parts vs Service split */}
        <SectionCard title="Parts vs Service Revenue">
          <div className="card-pad">
            <div className="mb-3 flex overflow-hidden rounded-md">
              <div className="bg-primary py-2 text-center text-xs font-semibold text-primary-fg" style={{ width: `${Math.max(partsPct, 8)}%` }}>Parts</div>
              <div className="bg-accent py-2 text-center text-xs font-semibold text-accent-fg" style={{ width: `${Math.max(100 - partsPct, 8)}%` }}>Service</div>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div><p className="text-muted-fg">Parts revenue</p><p className="tabular text-lg font-semibold">{money(report.partsRevenue)}</p></div>
              <div><p className="text-muted-fg">Service revenue</p><p className="tabular text-lg font-semibold">{money(report.serviceRevenue)}</p></div>
            </div>
          </div>
        </SectionCard>

        {/* Sales by category */}
        <SectionCard title="Sales by Category">
          <div className="table-wrap max-h-72 overflow-y-auto">
            <table className="data">
              <thead><tr><th>Category</th><th className="text-right">Qty</th><th className="text-right">Revenue</th></tr></thead>
              <tbody>
                {byCategory.length === 0 && <tr><td colSpan={3} className="py-4 text-center text-muted-fg">No parts sold in range.</td></tr>}
                {byCategory.map((c, i) => (
                  <tr key={i}><td className="font-medium">{c.name}</td><td className="tabular text-right text-muted-fg">{num(c.qty)}</td><td className="tabular text-right font-medium">{money(c.revenue)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>

      {/* Profit / COGS + Inventory valuation */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SectionCard title="Profit Margin (range)">
          <div className="card-pad space-y-2 text-sm">
            <Line label="Revenue (parts + service)" value={money(partsService)} />
            <Line label="Cost of goods sold" value={`− ${money(report.cogs)}`} muted />
            <div className="flex justify-between border-t border-border pt-2 text-base font-bold"><span>Gross profit</span><span className="tabular text-success">{money(report.grossProfit)}</span></div>
            <Line label="Margin" value={`${report.margin.toFixed(1)}%`} />
          </div>
        </SectionCard>

        <SectionCard title="Inventory Valuation (current)">
          <div className="card-pad space-y-2 text-sm">
            <Line label="SKUs / Units" value={`${num(valuation.skus)} / ${num(valuation.units)}`} />
            <Line label="Value at cost" value={money(valuation.atCost)} />
            <Line label="Value at retail" value={money(valuation.atRetail)} />
            <div className="flex justify-between border-t border-border pt-2 font-semibold"><span>Potential profit</span><span className="tabular text-accent">{money(valuation.potentialProfit)}</span></div>
          </div>
        </SectionCard>
      </div>

      {/* Aging / receivables */}
      <div className="mt-4">
        <SectionCard title={`Customer Receivables — ${money(aging.total)} outstanding`}>
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>Customer</th><th className="text-right">Balance</th></tr></thead>
              <tbody>
                {aging.customers.length === 0 && <tr><td colSpan={2} className="py-4 text-center text-muted-fg">No outstanding balances.</td></tr>}
                {aging.customers.map((c) => (
                  <tr key={c.id}><td><Link href={`/customers/${c.id}`} className="font-medium text-accent hover:underline">{c.name}</Link></td><td className="text-right"><Badge tone="warning">{money(c.balance)}</Badge></td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}

function Line({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return <div className={`flex justify-between ${muted ? "text-muted-fg" : ""}`}><span>{label}</span><span className="tabular font-medium">{value}</span></div>;
}
