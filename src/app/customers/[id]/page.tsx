import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { money, dateShort, num } from "@/lib/format";
import { PageHeader, SectionCard, Badge, StatCard, type Tone } from "@/components/ui";
import { Icon } from "@/components/icons";
import { JOB_STATUS_LABELS, JOB_STATUS_TONE } from "@/lib/constants";
import { addVehicle, settleCredit } from "../actions";

export const dynamic = "force-dynamic";

export default async function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const customer = await db.customer.findUnique({
    where: { id },
    include: {
      vehicles: { orderBy: { createdAt: "desc" } },
      invoices: { orderBy: { createdAt: "desc" }, take: 20 },
      jobCards: { include: { vehicle: true }, orderBy: { createdAt: "desc" }, take: 20 },
    },
  });
  if (!customer) notFound();

  const lifetime = customer.invoices.filter((i) => i.type !== "return").reduce((s, i) => s + i.total, 0);

  return (
    <div>
      <PageHeader title={customer.name} subtitle={customer.type === "business" ? "Business / Fleet account" : "Individual customer"}>
        <Link href={`/customers/${customer.id}/edit`} className="btn-outline btn-sm"><Icon.Settings size={16} /> Edit</Link>
        <Link href="/pos" className="btn-accent btn-sm"><Icon.Plus size={16} /> New Sale</Link>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Outstanding" value={money(customer.balance)} sub={`Limit ${money(customer.creditLimit)}`} icon="Money" tone={customer.balance > 0 ? "warning" : "success"} />
        <StatCard label="Lifetime Spend" value={money(lifetime)} icon="TrendUp" tone="success" />
        <StatCard label="Vehicles" value={num(customer.vehicles.length)} icon="Car" tone="info" />
        <StatCard label="Visits" value={num(customer.invoices.length + customer.jobCards.length)} icon="Receipt" tone="primary" />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {/* Vehicles */}
          <SectionCard title="Vehicles">
            <div className="table-wrap">
              <table className="data">
                <thead><tr><th>Plate</th><th>Make / Model</th><th className="text-right">Year</th><th className="text-right">Mileage</th></tr></thead>
                <tbody>
                  {customer.vehicles.length === 0 && <tr><td colSpan={4} className="py-4 text-center text-muted-fg">No vehicles on file.</td></tr>}
                  {customer.vehicles.map((v) => (
                    <tr key={v.id}>
                      <td className="tabular font-medium">{v.plateNo}</td>
                      <td>{v.make} {v.model}</td>
                      <td className="tabular text-right text-muted-fg">{v.year ?? "—"}</td>
                      <td className="tabular text-right text-muted-fg">{v.mileage ? num(v.mileage) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <form action={addVehicle.bind(null, customer.id)} className="card-pad grid grid-cols-2 gap-2 border-t border-border sm:grid-cols-6 sm:items-end">
              <div className="col-span-2 sm:col-span-2"><label className="label">Plate *</label><input name="plateNo" required className="input tabular" placeholder="ABC-1234" /></div>
              <div><label className="label">Make</label><input name="make" className="input" /></div>
              <div><label className="label">Model</label><input name="model" className="input" /></div>
              <div><label className="label">Year</label><input name="year" type="number" className="input tabular" /></div>
              <button className="btn-primary" type="submit"><Icon.Plus size={16} /> Add</button>
            </form>
          </SectionCard>

          {/* Service history */}
          <SectionCard title="Service History">
            <div className="table-wrap">
              <table className="data">
                <thead><tr><th>Job #</th><th>Vehicle</th><th>Complaint</th><th>Status</th><th className="text-right">Date</th></tr></thead>
                <tbody>
                  {customer.jobCards.length === 0 && <tr><td colSpan={5} className="py-4 text-center text-muted-fg">No service history.</td></tr>}
                  {customer.jobCards.map((j) => (
                    <tr key={j.id}>
                      <td><Link href={`/jobs/${j.id}`} className="tabular text-accent hover:underline">{j.jobNo}</Link></td>
                      <td className="text-sm">{j.vehicle.plateNo}</td>
                      <td className="max-w-[180px] truncate text-sm text-muted-fg">{j.complaint ?? "—"}</td>
                      <td><Badge tone={(JOB_STATUS_TONE[j.status] as Tone) ?? "muted"}>{JOB_STATUS_LABELS[j.status]}</Badge></td>
                      <td className="tabular text-right text-xs text-muted-fg">{dateShort(j.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>

          {/* Purchase history */}
          <SectionCard title="Purchase History">
            <div className="table-wrap">
              <table className="data">
                <thead><tr><th>Invoice #</th><th>Type</th><th className="text-right">Total</th><th>Status</th><th className="text-right">Date</th></tr></thead>
                <tbody>
                  {customer.invoices.length === 0 && <tr><td colSpan={5} className="py-4 text-center text-muted-fg">No purchases yet.</td></tr>}
                  {customer.invoices.map((inv) => (
                    <tr key={inv.id}>
                      <td><Link href={`/invoices/${inv.id}`} className="tabular text-accent hover:underline">{inv.invoiceNo}</Link></td>
                      <td><Badge tone={inv.type === "return" ? "danger" : "muted"}>{inv.type}</Badge></td>
                      <td className="tabular text-right font-medium">{money(inv.total)}</td>
                      <td><Badge tone={inv.status === "paid" ? "success" : inv.status === "partial" ? "warning" : "danger"}>{inv.status}</Badge></td>
                      <td className="tabular text-right text-xs text-muted-fg">{dateShort(inv.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </div>

        {/* Right rail */}
        <div className="space-y-4">
          <SectionCard title="Contact">
            <div className="card-pad space-y-2 text-sm">
              <Info icon="Users" label={customer.phone ?? "No phone"} />
              {customer.email && <Info icon="Receipt" label={customer.email} />}
              {customer.address && <Info icon="Truck" label={customer.address} />}
              {customer.notes && <p className="rounded-md bg-muted/50 p-2 text-xs text-muted-fg">{customer.notes}</p>}
            </div>
          </SectionCard>

          {customer.balance > 0 && (
            <SectionCard title="Settle Credit">
              <form action={settleCredit.bind(null, customer.id)} className="card-pad space-y-3">
                <div className="rounded-md bg-warning/10 p-3 text-center">
                  <p className="text-xs text-muted-fg">Outstanding balance</p>
                  <p className="tabular text-2xl font-bold text-warning">{money(customer.balance)}</p>
                </div>
                <div>
                  <label className="label" htmlFor="amount">Payment received</label>
                  <input id="amount" name="amount" type="number" step="0.01" max={customer.balance} defaultValue={customer.balance} className="input tabular" />
                </div>
                <button className="btn-primary w-full" type="submit"><Icon.Money size={16} /> Record Payment</button>
              </form>
            </SectionCard>
          )}
        </div>
      </div>
    </div>
  );
}

function Info({ icon, label }: { icon: any; label: string }) {
  const IconCmp = (Icon as any)[icon];
  return (
    <p className="flex items-center gap-2">
      <IconCmp size={15} className="text-muted-fg" />
      {label}
    </p>
  );
}
