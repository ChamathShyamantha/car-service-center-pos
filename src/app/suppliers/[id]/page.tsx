import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { money, dateShort, num } from "@/lib/format";
import { PageHeader, SectionCard, Badge, StatCard } from "@/components/ui";
import { Icon } from "@/components/icons";
import { PoBuilder } from "./PoBuilder";
import { receivePurchaseOrder, settlePayable } from "../actions";

export const dynamic = "force-dynamic";

export default async function SupplierDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supplier = await db.supplier.findUnique({
    where: { id },
    include: { purchaseOrders: { include: { _count: { select: { items: true } } }, orderBy: { createdAt: "desc" } } },
  });
  if (!supplier) notFound();

  const purchased = supplier.purchaseOrders.filter((p) => p.status === "received").reduce((s, p) => s + p.total, 0);

  return (
    <div>
      <PageHeader title={supplier.name} subtitle={supplier.paymentTerms ?? "Supplier"}>
        <Link href={`/suppliers/${supplier.id}/edit`} className="btn-outline btn-sm"><Icon.Settings size={16} /> Edit</Link>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Payable" value={money(supplier.balance)} icon="Money" tone={supplier.balance > 0 ? "info" : "success"} />
        <StatCard label="Purchased" value={money(purchased)} sub="received POs" icon="Truck" tone="primary" />
        <StatCard label="Purchase Orders" value={num(supplier.purchaseOrders.length)} icon="Report" tone="muted" />
        <StatCard label="Terms" value={supplier.paymentTerms ?? "—"} icon="Clock" tone="muted" />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SectionCard title="Purchase Orders" action={<PoBuilder supplierId={supplier.id} />}>
            <div className="table-wrap">
              <table className="data">
                <thead><tr><th>PO #</th><th>Date</th><th className="text-right">Items</th><th className="text-right">Total</th><th>Status</th><th></th></tr></thead>
                <tbody>
                  {supplier.purchaseOrders.length === 0 && <tr><td colSpan={6} className="py-4 text-center text-muted-fg">No purchase orders.</td></tr>}
                  {supplier.purchaseOrders.map((po) => (
                    <tr key={po.id}>
                      <td className="tabular font-medium">{po.poNo}</td>
                      <td className="tabular text-sm text-muted-fg">{dateShort(po.createdAt)}</td>
                      <td className="tabular text-right text-muted-fg">{po._count.items}</td>
                      <td className="tabular text-right font-medium">{money(po.total)}</td>
                      <td><Badge tone={po.status === "received" ? "success" : po.status === "sent" ? "info" : "muted"}>{po.status}</Badge></td>
                      <td>
                        {po.status !== "received" && (
                          <form action={receivePurchaseOrder.bind(null, po.id)}>
                            <button className="btn-primary btn-sm"><Icon.Check size={14} /> Receive (GRN)</button>
                          </form>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </div>

        <div className="space-y-4">
          <SectionCard title="Contact">
            <div className="card-pad space-y-2 text-sm">
              {supplier.phone && <p className="flex items-center gap-2"><Icon.Users size={15} className="text-muted-fg" />{supplier.phone}</p>}
              {supplier.email && <p className="flex items-center gap-2"><Icon.Receipt size={15} className="text-muted-fg" />{supplier.email}</p>}
              {supplier.address && <p className="flex items-center gap-2"><Icon.Truck size={15} className="text-muted-fg" />{supplier.address}</p>}
            </div>
          </SectionCard>

          {supplier.balance > 0 && (
            <SectionCard title="Pay Supplier">
              <form action={settlePayable.bind(null, supplier.id)} className="card-pad space-y-3">
                <div className="rounded-md bg-info/10 p-3 text-center">
                  <p className="text-xs text-muted-fg">Outstanding payable</p>
                  <p className="tabular text-2xl font-bold text-info">{money(supplier.balance)}</p>
                </div>
                <input name="amount" type="number" step="0.01" max={supplier.balance} defaultValue={supplier.balance} className="input tabular" />
                <button className="btn-primary w-full" type="submit"><Icon.Money size={16} /> Record Payment</button>
              </form>
            </SectionCard>
          )}
        </div>
      </div>
    </div>
  );
}
