import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { money, num, dateTime } from "@/lib/format";
import { PageHeader, SectionCard, Badge, StatCard } from "@/components/ui";
import { ProductForm } from "../ProductForm";
import { updateProduct, adjustStock } from "../actions";

export const dynamic = "force-dynamic";

export default async function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [product, categories, settings, movements] = await Promise.all([
    db.product.findUnique({ where: { id } }),
    db.category.findMany({ orderBy: { name: "asc" } }),
    getSettings(),
    db.stockMovement.findMany({ where: { productId: id }, orderBy: { createdAt: "desc" }, take: 15 }),
  ]);
  if (!product) notFound();

  const margin = product.retailPrice > 0 ? ((product.retailPrice - product.costPrice) / product.retailPrice) * 100 : 0;
  const available = product.qtyOnHand - product.qtyReserved;

  return (
    <div>
      <PageHeader title={product.name} subtitle={`${product.itemCode}${product.brand ? " · " + product.brand : ""}`} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="On Hand" value={num(product.qtyOnHand)} sub={`${num(available)} available`} icon="Inventory" tone={product.qtyOnHand <= product.reorderLevel ? "warning" : "primary"} />
        <StatCard label="Reserved" value={num(product.qtyReserved)} sub="on open jobs" icon="Wrench" tone="info" />
        <StatCard label="Retail Price" value={money(product.retailPrice)} sub={`Cost ${money(product.costPrice)}`} icon="Money" tone="success" />
        <StatCard label="Margin" value={`${margin.toFixed(0)}%`} sub={`Stock value ${money(product.qtyOnHand * product.costPrice)}`} icon="TrendUp" tone="accent" />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ProductForm
            action={updateProduct.bind(null, product.id)}
            categories={categories}
            product={product}
            defaultTaxRate={settings.defaultTaxRate}
          />
        </div>

        <div className="space-y-4">
          <SectionCard title="Adjust Stock">
            <form action={adjustStock.bind(null, product.id)} className="card-pad space-y-3">
              <div>
                <label className="label" htmlFor="delta">Quantity change (+ in / − out)</label>
                <input id="delta" name="delta" type="number" className="input tabular" placeholder="e.g. -2 or 10" required />
              </div>
              <div>
                <label className="label" htmlFor="reason">Reason</label>
                <select id="reason" name="reason" className="input">
                  <option>Manual adjustment</option>
                  <option>Stock-take correction</option>
                  <option>Damaged / write-off</option>
                  <option>Found stock</option>
                  <option>Goods received</option>
                </select>
              </div>
              <button className="btn-primary w-full" type="submit">Apply Adjustment</button>
            </form>
          </SectionCard>

          <SectionCard title="Stock Movements">
            <div className="table-wrap max-h-[360px] overflow-y-auto">
              <table className="data">
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Type</th>
                    <th className="text-right">Qty</th>
                    <th className="text-right">Bal</th>
                  </tr>
                </thead>
                <tbody>
                  {movements.length === 0 && (
                    <tr><td colSpan={4} className="py-4 text-center text-muted-fg">No movements.</td></tr>
                  )}
                  {movements.map((m) => (
                    <tr key={m.id}>
                      <td className="whitespace-nowrap text-xs text-muted-fg">{dateTime(m.createdAt)}</td>
                      <td>
                        <Badge tone={m.qty >= 0 ? "success" : "danger"}>{m.type}</Badge>
                        {m.note && <span className="block text-[11px] text-muted-fg">{m.note}</span>}
                      </td>
                      <td className={`tabular text-right font-medium ${m.qty >= 0 ? "text-success" : "text-danger"}`}>
                        {m.qty > 0 ? "+" : ""}{m.qty}
                      </td>
                      <td className="tabular text-right text-muted-fg">{m.balance}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}
