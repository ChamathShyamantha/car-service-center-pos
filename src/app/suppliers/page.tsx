import Link from "next/link";
import { db } from "@/lib/db";
import { money, num } from "@/lib/format";
import { PageHeader, Badge, LinkButton, EmptyState } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function SuppliersPage() {
  const suppliers = await db.supplier.findMany({
    include: { _count: { select: { purchaseOrders: true } } },
    orderBy: { name: "asc" },
  });
  const payables = suppliers.reduce((s, x) => s + Math.max(0, x.balance), 0);

  return (
    <div>
      <PageHeader title="Suppliers" subtitle={`${num(suppliers.length)} suppliers · ${money(payables)} payable`}>
        <LinkButton href="/suppliers/new" variant="accent" icon="Plus">Add Supplier</LinkButton>
      </PageHeader>

      <div className="card">
        <div className="table-wrap">
          {suppliers.length === 0 ? (
            <div className="card-pad"><EmptyState icon="Truck" title="No suppliers" hint="Add suppliers to raise purchase orders." action={<LinkButton href="/suppliers/new" variant="accent" icon="Plus">Add Supplier</LinkButton>} /></div>
          ) : (
            <table className="data">
              <thead><tr><th>Name</th><th>Phone</th><th>Terms</th><th className="text-right">POs</th><th className="text-right">Payable</th></tr></thead>
              <tbody>
                {suppliers.map((s) => (
                  <tr key={s.id}>
                    <td><Link href={`/suppliers/${s.id}`} className="font-medium text-accent hover:underline">{s.name}</Link></td>
                    <td className="tabular text-sm text-muted-fg">{s.phone ?? "—"}</td>
                    <td className="text-sm text-muted-fg">{s.paymentTerms ?? "—"}</td>
                    <td className="tabular text-right text-muted-fg">{s._count.purchaseOrders}</td>
                    <td className="text-right">{s.balance > 0 ? <Badge tone="info">{money(s.balance)}</Badge> : <span className="tabular text-muted-fg">{money(0)}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
