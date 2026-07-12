import Link from "next/link";
import { getDashboard } from "@/lib/dashboard";
import { money, num } from "@/lib/format";
import { PageHeader, StatCard, SectionCard, Badge, EmptyState, type Tone } from "@/components/ui";
import { BarChart } from "@/components/BarChart";
import { Icon } from "@/components/icons";
import { JOB_STATUS_LABELS, JOB_STATUS_TONE } from "@/lib/constants";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const d = await getDashboard();

  return (
    <div>
      <PageHeader title="Dashboard" subtitle="Today at a glance across counter and workshop." />

      {/* KPI row */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Today's Sales" value={money(d.todaySales)} sub={`${d.invoiceCount} invoices`} icon="Money" tone="success" />
        <StatCard label="Avg. Bill" value={money(d.avgBill)} sub="per invoice today" icon="Receipt" tone="info" />
        <StatCard label="Cars in Workshop" value={num(d.openJobsTotal)} sub="open job cards" icon="Wrench" tone="accent" />
        <StatCard label="Low Stock Items" value={num(d.lowStockCount)} sub="at/below reorder point" icon="Alert" tone="warning" />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Sales trend */}
        <SectionCard title="Sales — Last 30 Days" className="lg:col-span-2">
          <div className="card-pad">
            <BarChart data={d.trend} />
          </div>
        </SectionCard>

        {/* Open jobs by status */}
        <SectionCard
          title="Workshop Status"
          action={
            <Link href="/jobs" className="text-xs font-medium text-accent hover:underline">
              View all
            </Link>
          }
        >
          <div className="card-pad space-y-2">
            {d.jobStatus.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-fg">No open job cards.</p>
            ) : (
              d.jobStatus.map(([status, count]) => (
                <div key={status} className="flex items-center justify-between">
                  <Badge tone={(JOB_STATUS_TONE[status] as Tone) ?? "muted"}>
                    {JOB_STATUS_LABELS[status] ?? status}
                  </Badge>
                  <span className="tabular text-sm font-semibold">{count}</span>
                </div>
              ))
            )}
          </div>
        </SectionCard>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Top selling items */}
        <SectionCard title="Top Items (This Month)" className="lg:col-span-2">
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Item</th>
                  <th className="text-right">Qty Sold</th>
                  <th className="text-right">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {d.topByRevenue.length === 0 && (
                  <tr>
                    <td colSpan={3} className="py-6 text-center text-muted-fg">
                      No sales this month yet.
                    </td>
                  </tr>
                )}
                {d.topByRevenue.map((p, i) => (
                  <tr key={i}>
                    <td className="font-medium">{p.name}</td>
                    <td className="tabular text-right">{num(p.qty)}</td>
                    <td className="tabular text-right font-semibold">{money(p.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>

        {/* Top services */}
        <SectionCard title="Top Services (This Month)">
          <div className="card-pad space-y-3">
            {d.topServices.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-fg">No services billed yet.</p>
            ) : (
              d.topServices.map((s, i) => (
                <div key={i} className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{s.name}</p>
                    <p className="text-xs text-muted-fg">{num(s.count)} jobs</p>
                  </div>
                  <span className="tabular text-sm font-semibold">{money(s.revenue)}</span>
                </div>
              ))
            )}
          </div>
        </SectionCard>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Low stock alerts */}
        <SectionCard
          title="Low Stock Alerts"
          className="lg:col-span-2"
          action={
            <Link href="/inventory?filter=low" className="text-xs font-medium text-accent hover:underline">
              Reorder list
            </Link>
          }
        >
          <div className="table-wrap">
            {d.lowStockItems.length === 0 ? (
              <div className="card-pad">
                <EmptyState icon="Check" title="Stock levels healthy" hint="No items are at or below their reorder point." />
              </div>
            ) : (
              <table className="data">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Item</th>
                    <th className="text-right">On Hand</th>
                    <th className="text-right">Reorder At</th>
                  </tr>
                </thead>
                <tbody>
                  {d.lowStockItems.slice(0, 8).map((p) => (
                    <tr key={p.id}>
                      <td className="tabular text-xs text-muted-fg">{p.itemCode}</td>
                      <td className="font-medium">{p.name}</td>
                      <td className="text-right">
                        <Badge tone={p.qtyOnHand === 0 ? "danger" : "warning"}>{p.qtyOnHand}</Badge>
                      </td>
                      <td className="tabular text-right text-muted-fg">{p.reorderLevel}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </SectionCard>

        {/* Financials + mechanics */}
        <div className="space-y-4">
          <SectionCard title="Outstanding">
            <div className="card-pad grid grid-cols-2 gap-3">
              <div>
                <p className="text-xs text-muted-fg">Customer credit</p>
                <p className="tabular mt-0.5 text-lg font-semibold text-warning">{money(d.receivables)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-fg">Supplier payables</p>
                <p className="tabular mt-0.5 text-lg font-semibold text-info">{money(d.payables)}</p>
              </div>
              <div className="col-span-2 flex items-center gap-2 rounded-md bg-muted px-3 py-2 text-xs text-muted-fg">
                <Icon.Clock size={14} />
                {d.deadStockCount} item{d.deadStockCount === 1 ? "" : "s"} unsold for 90+ days
              </div>
            </div>
          </SectionCard>

          <SectionCard title="Mechanic Performance">
            <div className="card-pad space-y-2.5">
              {d.mechanicPerf.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-fg">No labor logged this month.</p>
              ) : (
                d.mechanicPerf.map((m, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 text-sm">
                    <div className="flex items-center gap-2">
                      <span className="grid h-7 w-7 place-items-center rounded-full bg-muted text-xs font-semibold">
                        {m.name.split(" ").map((w) => w[0]).join("").slice(0, 2)}
                      </span>
                      <span className="font-medium">{m.name}</span>
                    </div>
                    <div className="text-right">
                      <span className="tabular font-semibold">{money(m.revenue)}</span>
                      <span className="ml-2 text-xs text-muted-fg">{m.jobs} jobs</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
