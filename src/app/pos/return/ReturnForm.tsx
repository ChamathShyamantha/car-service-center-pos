"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icons";
import { money } from "@/lib/format";
import { RETURN_REASONS, PAYMENT_METHODS, PAYMENT_METHOD_LABELS } from "@/lib/constants";
import { processReturn } from "../actions";

type Item = { id: string; productId: string | null; description: string; qty: number; unitPrice: number; taxRate: number; alreadyReturned: number };

export function ReturnForm({
  invoiceId,
  invoiceNo,
  items,
}: {
  invoiceId: string;
  invoiceNo: string;
  items: Item[];
}) {
  const router = useRouter();
  const [qtys, setQtys] = useState<Record<string, number>>({});
  const [reason, setReason] = useState<string>(RETURN_REASONS[0]);
  const [method, setMethod] = useState("cash");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refund = items.reduce((s, it) => {
    const q = qtys[it.id] ?? 0;
    return s + q * it.unitPrice * (1 + it.taxRate / 100);
  }, 0);
  const anySelected = Object.values(qtys).some((q) => q > 0);

  async function submit() {
    setBusy(true);
    setError(null);
    const res = await processReturn({
      originalInvoiceId: invoiceId,
      reason,
      method,
      lines: items
        .map((it) => ({ productId: it.productId, description: it.description, qty: qtys[it.id] ?? 0, unitPrice: it.unitPrice, taxRate: it.taxRate }))
        .filter((l) => l.qty > 0),
    });
    if (res.ok && res.invoiceId) router.push(`/invoices/${res.invoiceId}?print=1`);
    else { setError(res.error ?? "Return failed"); setBusy(false); }
  }

  return (
    <div className="card">
      <div className="border-b border-border px-5 py-3">
        <h2 className="text-sm font-semibold">Return items from {invoiceNo}</h2>
        <p className="text-xs text-muted-fg">Set the quantity to return for each line. Stock will be added back.</p>
      </div>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Item</th>
              <th className="text-right">Sold</th>
              <th className="text-right">Unit Price</th>
              <th className="text-center">Return Qty</th>
              <th className="text-right">Refund</th>
            </tr>
          </thead>
          <tbody>
            {items.map((it) => {
              const max = it.qty - it.alreadyReturned;
              const q = qtys[it.id] ?? 0;
              const lineRefund = q * it.unitPrice * (1 + it.taxRate / 100);
              return (
                <tr key={it.id}>
                  <td className="font-medium">{it.description}</td>
                  <td className="tabular text-right">{it.qty}{it.alreadyReturned > 0 && <span className="text-xs text-muted-fg"> (−{it.alreadyReturned})</span>}</td>
                  <td className="tabular text-right">{money(it.unitPrice)}</td>
                  <td>
                    <input
                      type="number"
                      min={0}
                      max={max}
                      value={q}
                      disabled={max <= 0}
                      onChange={(e) => setQtys((p) => ({ ...p, [it.id]: Math.max(0, Math.min(max, parseInt(e.target.value) || 0)) }))}
                      className="input tabular mx-auto w-20 text-center"
                    />
                  </td>
                  <td className="tabular text-right font-medium">{money(lineRefund)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="grid grid-cols-1 gap-4 border-t border-border p-5 sm:grid-cols-3">
        <div>
          <label className="label" htmlFor="reason">Reason</label>
          <select id="reason" className="input" value={reason} onChange={(e) => setReason(e.target.value)}>
            {RETURN_REASONS.map((r) => <option key={r}>{r}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="method">Refund via</label>
          <select id="method" className="input" value={method} onChange={(e) => setMethod(e.target.value)}>
            {PAYMENT_METHODS.filter((m) => m !== "credit").map((m) => <option key={m} value={m}>{PAYMENT_METHOD_LABELS[m]}</option>)}
          </select>
        </div>
        <div className="flex flex-col justify-end">
          <p className="label">Total refund</p>
          <p className="tabular text-2xl font-bold text-accent">{money(refund)}</p>
        </div>
      </div>
      {error && <p className="px-5 pb-3 text-sm text-danger" role="alert">{error}</p>}
      <div className="flex justify-end gap-2 border-t border-border p-4">
        <button className="btn-accent" disabled={!anySelected || busy} onClick={submit}>
          {busy ? "Processing…" : <><Icon.Return size={16} /> Process Refund</>}
        </button>
      </div>
    </div>
  );
}
