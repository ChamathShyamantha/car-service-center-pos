import Link from "next/link";
import { db } from "@/lib/db";
import { money, num } from "@/lib/format";
import { PageHeader, Badge, LinkButton, EmptyState } from "@/components/ui";
import { SearchInput } from "@/components/SearchInput";

export const dynamic = "force-dynamic";

export default async function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; filter?: string; cat?: string }>;
}) {
  const { q, filter, cat } = await searchParams;
  const term = (q ?? "").trim();

  const where: any = { active: true };
  if (cat) where.categoryId = cat;
  if (term) {
    where.OR = [
      { itemCode: { contains: term } },
      { name: { contains: term } },
      { partNo: { contains: term } },
      { oemNumbers: { contains: term } },
      { brand: { contains: term } },
      { compatibility: { contains: term } },
    ];
  }

  const [productsRaw, categories, totals] = await Promise.all([
    db.product.findMany({
      where,
      include: { category: true },
      orderBy: { name: "asc" },
      take: 300,
    }),
    db.category.findMany({ orderBy: { name: "asc" } }),
    db.product.aggregate({ where: { active: true }, _count: true }),
  ]);

  const products =
    filter === "low"
      ? productsRaw.filter((p) => p.qtyOnHand <= p.reorderLevel)
      : productsRaw;

  const stockValue = productsRaw.reduce((s, p) => s + p.qtyOnHand * p.costPrice, 0);
  const lowCount = productsRaw.filter((p) => p.qtyOnHand <= p.reorderLevel).length;

  return (
    <div>
      <PageHeader title="Inventory" subtitle={`${num(totals._count)} active products · stock value ${money(stockValue)}`}>
        <LinkButton href="/inventory/new" variant="accent" icon="Plus">
          Add Product
        </LinkButton>
      </PageHeader>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchInput placeholder="Search code, name, part #, OEM, vehicle…" />
        <div className="flex flex-wrap gap-1.5">
          <FilterChip href="/inventory" active={!filter && !cat} label="All" />
          <FilterChip href="/inventory?filter=low" active={filter === "low"} label={`Low stock (${lowCount})`} />
          {categories.map((c) => (
            <FilterChip key={c.id} href={`/inventory?cat=${c.id}`} active={cat === c.id} label={c.name} />
          ))}
        </div>
      </div>

      <div className="card">
        <div className="table-wrap">
          {products.length === 0 ? (
            <div className="card-pad">
              <EmptyState
                icon="Inventory"
                title="No products found"
                hint={term ? `Nothing matches “${term}”.` : "Add your first product to start selling."}
                action={<LinkButton href="/inventory/new" variant="accent" icon="Plus">Add Product</LinkButton>}
              />
            </div>
          ) : (
            <table className="data">
              <thead>
                <tr>
                  <th>Item Code</th>
                  <th>Name</th>
                  <th>Brand / Category</th>
                  <th className="text-right">Cost</th>
                  <th className="text-right">Retail</th>
                  <th className="text-right">On Hand</th>
                  <th>Bin</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => {
                  const low = p.qtyOnHand <= p.reorderLevel;
                  return (
                    <tr key={p.id}>
                      <td>
                        <Link href={`/inventory/${p.id}`} className="tabular font-medium text-accent hover:underline">
                          {p.itemCode}
                        </Link>
                      </td>
                      <td className="max-w-[260px]">
                        <span className="font-medium">{p.name}</span>
                        {p.compatibility && <span className="block truncate text-xs text-muted-fg">{p.compatibility}</span>}
                      </td>
                      <td className="text-sm text-muted-fg">
                        {p.brand ?? "—"}
                        {p.category && <span className="block text-xs">{p.category.name}</span>}
                      </td>
                      <td className="tabular text-right text-muted-fg">{money(p.costPrice)}</td>
                      <td className="tabular text-right font-medium">{money(p.retailPrice)}</td>
                      <td className="text-right">
                        {low ? (
                          <Badge tone={p.qtyOnHand === 0 ? "danger" : "warning"}>{p.qtyOnHand}</Badge>
                        ) : (
                          <span className="tabular font-medium">{p.qtyOnHand}</span>
                        )}
                        {p.qtyReserved > 0 && <span className="ml-1 text-xs text-muted-fg">({p.qtyReserved} rsvd)</span>}
                      </td>
                      <td className="tabular text-xs text-muted-fg">{p.binLocation ?? "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

function FilterChip({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link
      href={href}
      className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
        active ? "border-primary bg-primary text-primary-fg" : "border-border bg-surface text-muted-fg hover:bg-muted"
      }`}
    >
      {label}
    </Link>
  );
}
