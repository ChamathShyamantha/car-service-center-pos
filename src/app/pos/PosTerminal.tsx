"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icons";
import { Badge } from "@/components/ui";
import { money } from "@/lib/format";
import { computeTotals, type CartLine } from "@/lib/pricing";
import { PRICE_LEVELS, PAYMENT_METHODS, PAYMENT_METHOD_LABELS } from "@/lib/constants";
import { checkoutSale, holdSale, deleteHeld } from "./actions";
import type { PosLine, PosPayment } from "./types";

type SearchProduct = {
  id: string;
  itemCode: string;
  name: string;
  brand: string | null;
  retailPrice: number;
  wholesalePrice: number;
  tradePrice: number;
  taxRate: number;
  qtyOnHand: number;
  qtyReserved: number;
  isCore: boolean;
  coreCharge: number;
};

type CartItem = PosLine & {
  prices: { retailPrice: number; wholesalePrice: number; tradePrice: number };
  overridden: boolean;
  maxQty: number;
};

type Employee = { id: string; name: string; role: string };
type Held = { id: string; ref: string; cartJson: string; createdAt: string };
type Customer = { id: string; name: string; phone: string | null; type: string; balance: number; creditLimit: number; priceLevel?: string };

export function PosTerminal({
  employees,
  heldSales,
}: {
  employees: Employee[];
  heldSales: Held[];
}) {
  const router = useRouter();
  const [lines, setLines] = useState<CartItem[]>([]);
  const [priceLevel, setPriceLevel] = useState<string>("retailPrice");
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [billDiscount, setBillDiscount] = useState(0);
  const [cashierId, setCashierId] = useState(employees[0]?.id ?? "");
  const [payOpen, setPayOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    searchRef.current?.focus();
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const priceKey = priceLevel as keyof CartItem["prices"];

  function addProduct(p: SearchProduct, qty = 1) {
    setLines((prev) => {
      const existing = prev.find((l) => l.productId === p.id);
      if (existing) {
        return prev.map((l) =>
          l.productId === p.id ? { ...l, qty: Math.min(l.qty + qty, Math.max(1, l.maxQty)) } : l,
        );
      }
      const unitPrice = p[priceKey as "retailPrice"] ?? p.retailPrice;
      return [
        ...prev,
        {
          productId: p.id,
          itemCode: p.itemCode,
          description: p.name,
          qty,
          unitPrice,
          discount: 0,
          taxRate: p.taxRate,
          isCore: p.isCore,
          coreCharge: p.coreCharge,
          prices: { retailPrice: p.retailPrice, wholesalePrice: p.wholesalePrice, tradePrice: p.tradePrice },
          overridden: false,
          maxQty: p.qtyOnHand,
        },
      ];
    });
  }

  function updateLine(id: string, patch: Partial<CartItem>) {
    setLines((prev) => prev.map((l) => (l.productId === id ? { ...l, ...patch } : l)));
  }
  function removeLine(id: string) {
    setLines((prev) => prev.filter((l) => l.productId !== id));
  }

  // Reprice non-overridden lines when the price level changes
  function changePriceLevel(level: string) {
    setPriceLevel(level);
    setLines((prev) =>
      prev.map((l) =>
        l.overridden ? l : { ...l, unitPrice: l.prices[level as keyof CartItem["prices"]] ?? l.unitPrice },
      ),
    );
  }

  const cartLines: CartLine[] = lines.map((l) => ({
    kind: "part",
    productId: l.productId,
    description: l.description,
    qty: l.qty,
    unitPrice: l.unitPrice,
    discount: l.discount,
    taxRate: l.taxRate,
  }));
  const totals = useMemo(() => computeTotals(cartLines, billDiscount), [JSON.stringify(cartLines), billDiscount]);

  function resetCart() {
    setLines([]);
    setBillDiscount(0);
    setCustomer(null);
    searchRef.current?.focus();
  }

  async function onHold() {
    if (!lines.length) return;
    const ref = window.prompt("Label this parked sale (e.g. customer or vehicle):", customer?.name ?? "");
    if (ref === null) return;
    await holdSale(ref, JSON.stringify({ lines, priceLevel, billDiscount }), customer?.id ?? null);
    setToast("Sale parked.");
    resetCart();
    router.refresh();
  }

  function resumeHeld(h: Held) {
    try {
      const data = JSON.parse(h.cartJson);
      setLines(data.lines ?? []);
      setPriceLevel(data.priceLevel ?? "retailPrice");
      setBillDiscount(data.billDiscount ?? 0);
    } catch {}
    deleteHeld(h.id).then(() => router.refresh());
  }

  async function onComplete(payments: PosPayment[]) {
    const res = await checkoutSale({
      lines: lines.map((l) => ({
        productId: l.productId,
        itemCode: l.itemCode,
        description: l.description,
        qty: l.qty,
        unitPrice: l.unitPrice,
        discount: l.discount,
        taxRate: l.taxRate,
      })),
      billDiscount,
      customerId: customer?.id ?? null,
      cashierId: cashierId || null,
      priceLevel,
      payments,
    });
    if (res.ok && res.invoiceId) {
      router.push(`/invoices/${res.invoiceId}?print=1`);
    } else {
      setToast(res.error ?? "Checkout failed");
      setPayOpen(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_400px]">
      {/* Left: search + cart */}
      <div className="flex min-h-[70vh] flex-col gap-3">
        <ProductSearch inputRef={searchRef} onAdd={addProduct} priceKey={priceKey} />

        <div className="card flex-1 overflow-hidden">
          {lines.length === 0 ? (
            <div className="flex h-full min-h-[300px] flex-col items-center justify-center gap-2 p-8 text-center">
              <div className="grid h-12 w-12 place-items-center rounded-full bg-muted text-muted-fg">
                <Icon.Bag size={24} />
              </div>
              <p className="font-medium">Cart is empty</p>
              <p className="max-w-xs text-sm text-muted-fg">
                Type an item code and press <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 text-xs">Enter</kbd> to add it instantly, or search by name / part number.
              </p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th className="text-center">Qty</th>
                    <th className="text-right">Unit Price</th>
                    <th className="text-right">Disc.</th>
                    <th className="text-right">Total</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((l) => {
                    const lineNet = Math.max(0, l.qty * l.unitPrice - l.discount);
                    const over = l.qty > l.maxQty;
                    return (
                      <tr key={l.productId}>
                        <td className="max-w-[220px]">
                          <span className="font-medium">{l.description}</span>
                          <span className="block tabular text-xs text-muted-fg">
                            {l.itemCode}
                            {over && <span className="ml-1 text-danger">· only {l.maxQty} in stock</span>}
                          </span>
                        </td>
                        <td>
                          <div className="mx-auto flex w-[92px] items-center rounded-md border border-border">
                            <button className="grid h-7 w-7 place-items-center hover:bg-muted" onClick={() => updateLine(l.productId, { qty: Math.max(1, l.qty - 1) })} aria-label="Decrease">
                              <Icon.Minus size={13} />
                            </button>
                            <input
                              className="tabular w-full min-w-0 border-0 bg-transparent px-0 text-center text-sm focus:outline-none"
                              value={l.qty}
                              onChange={(e) => updateLine(l.productId, { qty: Math.max(1, parseInt(e.target.value) || 1) })}
                            />
                            <button className="grid h-7 w-7 place-items-center hover:bg-muted" onClick={() => updateLine(l.productId, { qty: l.qty + 1 })} aria-label="Increase">
                              <Icon.Plus size={13} />
                            </button>
                          </div>
                        </td>
                        <td className="text-right">
                          <input
                            className="tabular w-20 rounded border border-transparent bg-transparent px-1 py-0.5 text-right hover:border-border focus:border-ring focus:outline-none"
                            type="number"
                            step="0.01"
                            value={l.unitPrice}
                            onChange={(e) => updateLine(l.productId, { unitPrice: parseFloat(e.target.value) || 0, overridden: true })}
                          />
                        </td>
                        <td className="text-right">
                          <input
                            className="tabular w-16 rounded border border-transparent bg-transparent px-1 py-0.5 text-right hover:border-border focus:border-ring focus:outline-none"
                            type="number"
                            step="0.01"
                            value={l.discount}
                            onChange={(e) => updateLine(l.productId, { discount: parseFloat(e.target.value) || 0 })}
                          />
                        </td>
                        <td className="tabular text-right font-semibold">{money(lineNet)}</td>
                        <td>
                          <button className="grid h-7 w-7 place-items-center rounded text-muted-fg hover:bg-danger/10 hover:text-danger" onClick={() => removeLine(l.productId)} aria-label="Remove">
                            <Icon.Trash size={15} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Held sales */}
        {heldSales.length > 0 && (
          <div className="card card-pad">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-fg">Parked Sales</p>
            <div className="flex flex-wrap gap-2">
              {heldSales.map((h) => (
                <button key={h.id} onClick={() => resumeHeld(h)} className="btn-outline btn-sm">
                  <Icon.Clock size={14} /> {h.ref}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Right: bill panel */}
      <div className="flex flex-col gap-3 lg:sticky lg:top-[72px] lg:h-fit">
        <div className="card card-pad space-y-3">
          {/* Price level */}
          <div>
            <p className="label">Price Level</p>
            <div className="grid grid-cols-3 gap-1.5">
              {PRICE_LEVELS.map((pl) => (
                <button
                  key={pl.key}
                  onClick={() => changePriceLevel(pl.key)}
                  className={`rounded-md border px-2 py-1.5 text-xs font-medium transition-colors ${
                    priceLevel === pl.key ? "border-primary bg-primary text-primary-fg" : "border-border hover:bg-muted"
                  }`}
                >
                  {pl.label}
                </button>
              ))}
            </div>
          </div>

          {/* Customer + cashier */}
          <CustomerPicker
            customer={customer}
            onChange={(c) => {
              setCustomer(c);
              if (c?.priceLevel) changePriceLevel(c.priceLevel);
            }}
          />
          <div>
            <label className="label" htmlFor="cashier">Served by</label>
            <select id="cashier" className="input" value={cashierId} onChange={(e) => setCashierId(e.target.value)}>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>{e.name} · {e.role}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Totals */}
        <div className="card card-pad space-y-2 text-sm">
          <Row label="Subtotal" value={money(totals.subtotal)} />
          {totals.lineDiscount > 0 && <Row label="Line discounts" value={`− ${money(totals.lineDiscount)}`} muted />}
          <div className="flex items-center justify-between">
            <span className="text-muted-fg">Bill discount</span>
            <input
              type="number"
              step="0.01"
              min="0"
              value={billDiscount}
              onChange={(e) => setBillDiscount(Math.max(0, parseFloat(e.target.value) || 0))}
              className="tabular w-24 rounded-md border border-border px-2 py-1 text-right focus:border-ring focus:outline-none"
            />
          </div>
          {totals.tax > 0 && <Row label="Tax" value={money(totals.tax)} muted />}
          <div className="flex items-center justify-between border-t border-border pt-2 text-lg font-bold">
            <span>Total</span>
            <span className="tabular text-accent">{money(totals.total)}</span>
          </div>
        </div>

        {/* Actions */}
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-outline" onClick={onHold} disabled={!lines.length}>
            <Icon.Clock size={16} /> Hold
          </button>
          <button className="btn-ghost text-danger hover:bg-danger/10" onClick={resetCart} disabled={!lines.length}>
            <Icon.X size={16} /> Clear
          </button>
          <button className="btn-accent btn-lg col-span-2" onClick={() => setPayOpen(true)} disabled={!lines.length}>
            <Icon.Money size={18} /> Take Payment · {money(totals.total)}
          </button>
        </div>
      </div>

      {payOpen && (
        <PaymentModal
          total={totals.total}
          hasCustomer={!!customer}
          onCancel={() => setPayOpen(false)}
          onComplete={onComplete}
        />
      )}

      {toast && (
        <div role="status" aria-live="polite" className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background shadow-pop animate-fade-in">
          {toast}
        </div>
      )}
    </div>
  );
}

function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className={muted ? "text-muted-fg" : ""}>{label}</span>
      <span className="tabular font-medium">{value}</span>
    </div>
  );
}

// ── Product search with keyboard support ─────────────────────────────
function ProductSearch({
  inputRef,
  onAdd,
  priceKey,
}: {
  inputRef: React.RefObject<HTMLInputElement | null>;
  onAdd: (p: SearchProduct, qty?: number) => void;
  priceKey: keyof SearchProduct;
}) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<SearchProduct[]>([]);
  const [exact, setExact] = useState<SearchProduct | null>(null);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!q.trim()) {
      setResults([]);
      setExact(null);
      setOpen(false);
      return;
    }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/products/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
        const data = await r.json();
        setResults(data.products);
        setExact(data.exact);
        setActive(0);
        setOpen(true);
      } catch {}
    }, 120);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  function commit(p: SearchProduct) {
    onAdd(p, 1);
    setQ("");
    setResults([]);
    setExact(null);
    setOpen(false);
    inputRef.current?.focus();
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter") {
      e.preventDefault();
      if (exact) return commit(exact);
      if (results[active]) return commit(results[active]);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div className="relative">
      <Icon.Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-fg" />
      <input
        ref={inputRef}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={onKeyDown}
        onFocus={() => q && setOpen(true)}
        placeholder="Scan or type item code, name, part #, OEM, or vehicle…"
        aria-label="Product search"
        className="input h-12 pl-10 text-base"
        autoComplete="off"
      />
      {open && results.length > 0 && (
        <div className="absolute z-30 mt-1 max-h-80 w-full overflow-y-auto rounded-md border border-border bg-surface shadow-pop">
          {results.map((p, i) => {
            const price = (p[priceKey] as number) ?? p.retailPrice;
            const avail = p.qtyOnHand - p.qtyReserved;
            return (
              <button
                key={p.id}
                onMouseEnter={() => setActive(i)}
                onClick={() => commit(p)}
                className={`flex w-full items-center gap-3 px-3 py-2 text-left ${i === active ? "bg-muted" : ""}`}
              >
                <span className="tabular w-24 shrink-0 text-xs text-muted-fg">{p.itemCode}</span>
                <span className="flex-1 truncate text-sm font-medium">
                  {p.name} {p.brand && <span className="text-muted-fg">· {p.brand}</span>}
                </span>
                <Badge tone={avail <= 0 ? "danger" : avail <= 3 ? "warning" : "muted"}>{avail} in stock</Badge>
                <span className="tabular w-20 shrink-0 text-right text-sm font-semibold">{money(price)}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Customer picker ──────────────────────────────────────────────────
function CustomerPicker({ customer, onChange }: { customer: Customer | null; onChange: (c: Customer | null) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Customer[]>([]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(async () => {
      const r = await fetch(`/api/customers/search?q=${encodeURIComponent(q)}`);
      const data = await r.json();
      setResults(data.customers);
    }, 150);
    return () => clearTimeout(t);
  }, [q, open]);

  if (customer) {
    return (
      <div>
        <p className="label">Customer</p>
        <div className="flex items-center justify-between rounded-md border border-border bg-muted/40 px-3 py-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{customer.name}</p>
            <p className="text-xs text-muted-fg">{customer.phone ?? customer.type}</p>
          </div>
          <button className="text-muted-fg hover:text-danger" onClick={() => onChange(null)} aria-label="Remove customer">
            <Icon.X size={16} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      <p className="label">Customer</p>
      <button className="input flex items-center gap-2 text-left text-muted-fg" onClick={() => setOpen((o) => !o)}>
        <Icon.Users size={16} /> Walk-in — click to attach account
      </button>
      {open && (
        <div className="absolute z-30 mt-1 w-full rounded-md border border-border bg-surface shadow-pop">
          <div className="p-2">
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or phone…" className="input" />
          </div>
          <div className="max-h-56 overflow-y-auto">
            {results.map((c) => (
              <button key={c.id} onClick={() => { onChange(c); setOpen(false); }} className="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-muted">
                <span>
                  <span className="text-sm font-medium">{c.name}</span>
                  <span className="block text-xs text-muted-fg">{c.phone ?? c.type}</span>
                </span>
                {c.type === "business" && <Badge tone="info">Fleet</Badge>}
              </button>
            ))}
            {results.length === 0 && <p className="px-3 py-3 text-center text-sm text-muted-fg">No matches</p>}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Payment modal (supports split payments) ──────────────────────────
function PaymentModal({
  total,
  hasCustomer,
  onCancel,
  onComplete,
}: {
  total: number;
  hasCustomer: boolean;
  onCancel: () => void;
  onComplete: (payments: PosPayment[]) => Promise<void>;
}) {
  const [rows, setRows] = useState<PosPayment[]>([{ method: "cash", amount: total }]);
  const [busy, setBusy] = useState(false);
  const paid = rows.reduce((s, r) => s + (r.amount || 0), 0);
  const change = paid - total;

  function setRow(i: number, patch: Partial<PosPayment>) {
    setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  }

  const quick = [total, Math.ceil(total / 5) * 5, Math.ceil(total / 10) * 10, Math.ceil(total / 50) * 50].filter(
    (v, i, arr) => arr.indexOf(v) === i,
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Take payment">
      <button className="absolute inset-0 bg-black/50 animate-fade-in" onClick={onCancel} aria-label="Cancel" />
      <div className="relative w-full max-w-md rounded-lg border border-border bg-surface p-5 shadow-pop animate-fade-in">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Take Payment</h2>
          <button onClick={onCancel} className="text-muted-fg hover:text-foreground" aria-label="Close"><Icon.X size={20} /></button>
        </div>

        <div className="mb-4 rounded-md bg-muted/50 p-3 text-center">
          <p className="text-xs uppercase tracking-wide text-muted-fg">Amount Due</p>
          <p className="tabular text-3xl font-bold text-accent">{money(total)}</p>
        </div>

        <div className="space-y-2">
          {rows.map((r, i) => (
            <div key={i} className="flex items-center gap-2">
              <select className="input flex-1" value={r.method} onChange={(e) => setRow(i, { method: e.target.value })}>
                {PAYMENT_METHODS.filter((m) => m !== "credit" || hasCustomer).map((m) => (
                  <option key={m} value={m}>{PAYMENT_METHOD_LABELS[m]}</option>
                ))}
              </select>
              <input type="number" step="0.01" className="input tabular w-32 text-right" value={r.amount} onChange={(e) => setRow(i, { amount: parseFloat(e.target.value) || 0 })} />
              {rows.length > 1 && (
                <button className="text-muted-fg hover:text-danger" onClick={() => setRows((p) => p.filter((_, idx) => idx !== i))} aria-label="Remove payment"><Icon.X size={16} /></button>
              )}
            </div>
          ))}
          <button className="btn-ghost btn-sm" onClick={() => setRows((p) => [...p, { method: "card", amount: Math.max(0, total - paid) }])}>
            <Icon.Plus size={14} /> Split payment
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {quick.map((v) => (
            <button key={v} className="btn-outline btn-sm" onClick={() => setRows([{ method: "cash", amount: v }])}>{money(v)}</button>
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between text-sm">
          <span className="text-muted-fg">{change >= 0 ? "Change" : "Balance on account"}</span>
          <span className={`tabular text-lg font-bold ${change >= 0 ? "text-success" : "text-warning"}`}>{money(Math.abs(change))}</span>
        </div>
        {change < 0 && !hasCustomer && (
          <p className="mt-1 text-xs text-danger">Attach a customer to sell on account, or collect full payment.</p>
        )}

        <button
          className="btn-accent btn-lg mt-4 w-full"
          disabled={busy || (change < 0 && !hasCustomer)}
          onClick={async () => { setBusy(true); await onComplete(rows.filter((r) => r.amount > 0)); setBusy(false); }}
        >
          {busy ? "Processing…" : <><Icon.Check size={18} /> Complete Sale</>}
        </button>
      </div>
    </div>
  );
}
