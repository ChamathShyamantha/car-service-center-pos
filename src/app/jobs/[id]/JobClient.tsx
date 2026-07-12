"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icons";
import { money } from "@/lib/format";
import { JOB_STATUSES, JOB_STATUS_LABELS } from "@/lib/constants";
import { setJobStatus, addJobPart, addJobLabor, convertToInvoice } from "../actions";

// ── Status stepper ───────────────────────────────────────────────────
export function JobStatusStepper({ jobId, current }: { jobId: string; current: string }) {
  const [busy, setBusy] = useState<string | null>(null);
  const currentIdx = JOB_STATUSES.indexOf(current as any);

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {JOB_STATUSES.map((st, i) => {
        const done = i < currentIdx;
        const active = i === currentIdx;
        return (
          <button
            key={st}
            disabled={busy !== null}
            onClick={async () => { setBusy(st); await setJobStatus(jobId, st); setBusy(null); }}
            className={`flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              active ? "bg-primary text-primary-fg" : done ? "bg-success/15 text-success" : "border border-border text-muted-fg hover:bg-muted"
            }`}
          >
            {done && <Icon.Check size={13} />}
            {busy === st ? "…" : JOB_STATUS_LABELS[st]}
          </button>
        );
      })}
    </div>
  );
}

// ── Add part (product search) ────────────────────────────────────────
type SearchProduct = { id: string; itemCode: string; name: string; retailPrice: number; qtyOnHand: number; qtyReserved: number };

export function AddPart({ jobId }: { jobId: string }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<SearchProduct[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!q.trim()) { setResults([]); return; }
    const t = setTimeout(async () => {
      const r = await fetch(`/api/products/search?q=${encodeURIComponent(q)}`);
      const data = await r.json();
      setResults(data.products);
    }, 150);
    return () => clearTimeout(t);
  }, [q]);

  async function add(p: SearchProduct) {
    setBusy(true);
    const fd = new FormData();
    fd.set("productId", p.id);
    fd.set("qty", "1");
    await addJobPart(jobId, fd);
    setQ("");
    setResults([]);
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="relative">
      <div className="relative">
        <Icon.Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-fg" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Add part — search code or name…" className="input pl-9" disabled={busy} />
      </div>
      {results.length > 0 && (
        <div className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-md border border-border bg-surface shadow-pop">
          {results.map((p) => {
            const avail = p.qtyOnHand - p.qtyReserved;
            return (
              <button key={p.id} onClick={() => add(p)} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-muted">
                <span className="tabular w-20 shrink-0 text-xs text-muted-fg">{p.itemCode}</span>
                <span className="flex-1 truncate text-sm font-medium">{p.name}</span>
                <span className={`text-xs ${avail <= 0 ? "text-danger" : "text-muted-fg"}`}>{avail} avail</span>
                <span className="tabular w-16 text-right text-sm font-semibold">{money(p.retailPrice)}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Add labor ────────────────────────────────────────────────────────
type Service = { id: string; name: string; flatRate: number; estHours: number };
type Mechanic = { id: string; name: string };

export function AddLabor({ jobId, services, mechanics, defaultRate }: { jobId: string; services: Service[]; mechanics: Mechanic[]; defaultRate: number }) {
  const router = useRouter();
  const [serviceId, setServiceId] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState(0);
  const [hours, setHours] = useState(0);
  const [mechanicId, setMechanicId] = useState("");
  const [busy, setBusy] = useState(false);

  function chooseService(id: string) {
    setServiceId(id);
    const svc = services.find((s) => s.id === id);
    if (svc) { setDescription(svc.name); setAmount(svc.flatRate); setHours(svc.estHours); }
  }

  async function submit() {
    if (!description) return;
    setBusy(true);
    const fd = new FormData();
    fd.set("serviceId", serviceId);
    fd.set("description", description);
    fd.set("amount", String(amount));
    fd.set("hours", String(hours));
    fd.set("rate", String(defaultRate));
    fd.set("mechanicId", mechanicId);
    await addJobLabor(jobId, fd);
    setServiceId(""); setDescription(""); setAmount(0); setHours(0);
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-end">
      <div className="sm:col-span-4">
        <label className="label">Service</label>
        <select className="input" value={serviceId} onChange={(e) => chooseService(e.target.value)}>
          <option value="">Custom…</option>
          {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>
      <div className="sm:col-span-4">
        <label className="label">Description</label>
        <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Labor description" />
      </div>
      <div className="sm:col-span-2">
        <label className="label">Amount</label>
        <input type="number" step="0.01" className="input tabular" value={amount} onChange={(e) => setAmount(parseFloat(e.target.value) || 0)} />
      </div>
      <div className="sm:col-span-2">
        <button className="btn-primary w-full" onClick={submit} disabled={busy || !description}>
          <Icon.Plus size={16} /> Add
        </button>
      </div>
      <div className="sm:col-span-12">
        <select className="input max-w-xs" value={mechanicId} onChange={(e) => setMechanicId(e.target.value)}>
          <option value="">Mechanic (optional)</option>
          {mechanics.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
      </div>
    </div>
  );
}

// ── Convert to invoice ───────────────────────────────────────────────
export function ConvertButton({ jobId }: { jobId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function go() {
    setBusy(true);
    setError(null);
    const res = await convertToInvoice(jobId);
    if (res.ok && res.invoiceId) router.push(`/invoices/${res.invoiceId}`);
    else { setError(res.error ?? "Failed"); setBusy(false); }
  }
  return (
    <div>
      <button className="btn-accent w-full" onClick={go} disabled={busy}>
        <Icon.Receipt size={16} /> {busy ? "Creating…" : "Convert to Invoice"}
      </button>
      {error && <p className="mt-1 text-xs text-danger" role="alert">{error}</p>}
    </div>
  );
}
