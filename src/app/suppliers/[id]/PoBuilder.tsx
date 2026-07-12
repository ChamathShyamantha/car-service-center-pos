"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icons";
import { money } from "@/lib/format";
import { createPurchaseOrder } from "../actions";

type Line = { productId: string; itemCode: string; name: string; qty: number; costPrice: number };
type SearchProduct = { id: string; itemCode: string; name: string; qtyOnHand: number; reorderLevel?: number };

export function PoBuilder({ supplierId }: { supplierId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<SearchProduct[]>([]);
  const [lines, setLines] = useState<Line[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!q.trim()) { setResults([]); return; }
    const t = setTimeout(async () => {
      const r = await fetch(`/api/products/search?q=${encodeURIComponent(q)}`);
      const data = await r.json();
      setResults(data.products);
    }, 150);
    return () => clearTimeout(t);
  }, [q]);

  function add(p: any) {
    if (lines.some((l) => l.productId === p.id)) return;
    setLines((prev) => [...prev, { productId: p.id, itemCode: p.itemCode, name: p.name, qty: 1, costPrice: 0 }]);
    setQ("");
    setResults([]);
  }
  const total = lines.reduce((s, l) => s + l.qty * l.costPrice, 0);

  async function submit() {
    setBusy(true);
    setError(null);
    const res = await createPurchaseOrder({ supplierId, lines });
    if (res.ok) { setLines([]); setOpen(false); setBusy(false); router.refresh(); }
    else { setError(res.error ?? "Failed"); setBusy(false); }
  }

  if (!open) {
    return <button className="btn-outline btn-sm" onClick={() => setOpen(true)}><Icon.Plus size={16} /> New Purchase Order</button>;
  }

  return (
    <div className="card-pad space-y-3">
      <div className="relative">
        <Icon.Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-fg" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Add product to order…" className="input pl-9" />
        {results.length > 0 && (
          <div className="absolute z-30 mt-1 max-h-56 w-full overflow-y-auto rounded-md border border-border bg-surface shadow-pop">
            {results.map((p) => (
              <button key={p.id} onClick={() => add(p)} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-muted">
                <span className="tabular w-20 text-xs text-muted-fg">{p.itemCode}</span>
                <span className="flex-1 truncate text-sm font-medium">{p.name}</span>
                <span className="text-xs text-muted-fg">{p.qtyOnHand} on hand</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {lines.length > 0 && (
        <div className="table-wrap">
          <table className="data">
            <thead><tr><th>Item</th><th className="text-right">Qty</th><th className="text-right">Unit Cost</th><th className="text-right">Total</th><th></th></tr></thead>
            <tbody>
              {lines.map((l, i) => (
                <tr key={l.productId}>
                  <td><span className="font-medium">{l.name}</span><span className="tabular block text-xs text-muted-fg">{l.itemCode}</span></td>
                  <td><input type="number" min={1} value={l.qty} onChange={(e) => setLines((p) => p.map((x, idx) => idx === i ? { ...x, qty: Math.max(1, parseInt(e.target.value) || 1) } : x))} className="input tabular w-20 text-right" /></td>
                  <td><input type="number" step="0.01" value={l.costPrice} onChange={(e) => setLines((p) => p.map((x, idx) => idx === i ? { ...x, costPrice: parseFloat(e.target.value) || 0 } : x))} className="input tabular w-24 text-right" /></td>
                  <td className="tabular text-right font-medium">{money(l.qty * l.costPrice)}</td>
                  <td><button onClick={() => setLines((p) => p.filter((_, idx) => idx !== i))} className="text-muted-fg hover:text-danger"><Icon.Trash size={15} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {error && <p className="text-sm text-danger" role="alert">{error}</p>}
      <div className="flex items-center justify-between">
        <span className="tabular font-semibold">Total: {money(total)}</span>
        <div className="flex gap-2">
          <button className="btn-ghost btn-sm" onClick={() => { setOpen(false); setLines([]); }}>Cancel</button>
          <button className="btn-accent btn-sm" disabled={busy || !lines.length} onClick={submit}>{busy ? "Saving…" : "Create PO"}</button>
        </div>
      </div>
    </div>
  );
}
