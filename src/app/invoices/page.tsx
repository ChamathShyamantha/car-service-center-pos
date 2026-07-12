import Link from "next/link";
import { db } from "@/lib/db";
import { money, dateTime, num } from "@/lib/format";
import { PageHeader, Badge, EmptyState, type Tone } from "@/components/ui";
import { SearchInput } from "@/components/SearchInput";

export const dynamic = "force-dynamic";

const STATUS_TONE: Record<string, Tone> = { paid: "success", partial: "warning", unpaid: "danger" };

export default async function InvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; type?: string }>;
}) {
  const { q, type } = await searchParams;
  const term = (q ?? "").trim();

  const where: any = {};
  if (type) where.type = type;
  if (term) {
    where.OR = [
      { invoiceNo: { contains: term } },
      { customer: { name: { contains: term } } },
    ];
  }

  const invoices = await db.salesInvoice.findMany({
    where,
    include: { customer: true, cashier: true, _count: { select: { items: true } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <div>
      <PageHeader title="Invoices" subtitle="All counter sales, workshop invoices, and credit notes." />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchInput placeholder="Search invoice # or customer…" />
        <div className="flex flex-wrap gap-1.5">
          {[
            { k: "", label: "All" },
            { k: "sale", label: "Sales" },
            { k: "job", label: "Workshop" },
            { k: "return", label: "Returns" },
          ].map((f) => (
            <Link
              key={f.k}
              href={f.k ? `/invoices?type=${f.k}` : "/invoices"}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                (type ?? "") === f.k ? "border-primary bg-primary text-primary-fg" : "border-border bg-surface text-muted-fg hover:bg-muted"
              }`}
            >
              {f.label}
            </Link>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          {invoices.length === 0 ? (
            <div className="card-pad">
              <EmptyState icon="Receipt" title="No invoices" hint={term ? `Nothing matches “${term}”.` : "Completed sales will appear here."} />
            </div>
          ) : (
            <table className="data">
              <thead>
                <tr>
                  <th>Invoice #</th>
                  <th>Date</th>
                  <th>Customer</th>
                  <th>Type</th>
                  <th className="text-right">Items</th>
                  <th className="text-right">Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td>
                      <Link href={`/invoices/${inv.id}`} className="tabular font-medium text-accent hover:underline">
                        {inv.invoiceNo}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap text-sm text-muted-fg">{dateTime(inv.createdAt)}</td>
                    <td>{inv.customer?.name ?? <span className="text-muted-fg">Walk-in</span>}</td>
                    <td>
                      <Badge tone={inv.type === "return" ? "danger" : inv.type === "job" ? "info" : "muted"}>
                        {inv.type}
                      </Badge>
                    </td>
                    <td className="tabular text-right text-muted-fg">{num(inv._count.items)}</td>
                    <td className="tabular text-right font-semibold">{money(inv.total)}</td>
                    <td><Badge tone={STATUS_TONE[inv.status] ?? "muted"}>{inv.status}</Badge></td>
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
