import Link from "next/link";
import { db } from "@/lib/db";
import { money, num } from "@/lib/format";
import { PageHeader, Badge, LinkButton, EmptyState } from "@/components/ui";
import { SearchInput } from "@/components/SearchInput";
import { Icon } from "@/components/icons";

export const dynamic = "force-dynamic";

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const term = (q ?? "").trim();

  const customers = await db.customer.findMany({
    where: term ? { OR: [{ name: { contains: term } }, { phone: { contains: term } }, { email: { contains: term } }] } : undefined,
    include: { _count: { select: { vehicles: true, invoices: true, jobCards: true } } },
    orderBy: { name: "asc" },
    take: 200,
  });

  const totalReceivable = customers.reduce((s, c) => s + Math.max(0, c.balance), 0);

  return (
    <div>
      <PageHeader title="Customers" subtitle={`${num(customers.length)} customers · ${money(totalReceivable)} outstanding`}>
        <LinkButton href="/customers/new" variant="accent" icon="Plus">Add Customer</LinkButton>
      </PageHeader>

      <div className="mb-4"><SearchInput placeholder="Search name, phone, email…" /></div>

      <div className="card">
        <div className="table-wrap">
          {customers.length === 0 ? (
            <div className="card-pad"><EmptyState icon="Users" title="No customers" hint={term ? `Nothing matches “${term}”.` : "Add your first customer."} action={<LinkButton href="/customers/new" variant="accent" icon="Plus">Add Customer</LinkButton>} /></div>
          ) : (
            <table className="data">
              <thead>
                <tr><th>Name</th><th>Type</th><th>Phone</th><th className="text-right">Vehicles</th><th className="text-right">Visits</th><th className="text-right">Balance</th></tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td><Link href={`/customers/${c.id}`} className="font-medium text-accent hover:underline">{c.name}</Link></td>
                    <td>{c.type === "business" ? <Badge tone="info">Fleet</Badge> : <span className="text-sm text-muted-fg">Individual</span>}</td>
                    <td className="tabular text-sm text-muted-fg">{c.phone ?? "—"}</td>
                    <td className="tabular text-right"><span className="inline-flex items-center gap-1"><Icon.Car size={14} className="text-muted-fg" />{c._count.vehicles}</span></td>
                    <td className="tabular text-right text-muted-fg">{c._count.invoices + c._count.jobCards}</td>
                    <td className="text-right">{c.balance > 0 ? <Badge tone="warning">{money(c.balance)}</Badge> : <span className="tabular text-muted-fg">{money(0)}</span>}</td>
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
