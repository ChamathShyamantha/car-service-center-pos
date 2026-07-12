"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { Badge, SectionCard } from "@/components/ui";
import { createJobCard } from "../actions";

type Vehicle = { id: string; plateNo: string; make: string | null; model: string | null; year: number | null };
type Customer = { id: string; name: string; phone: string | null; type: string; vehicles: Vehicle[] };
type Employee = { id: string; name: string; role: string };

export function NewJobForm({ mechanics }: { mechanics: Employee[] }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Customer[]>([]);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [newCustomer, setNewCustomer] = useState(false);
  const [vehicleId, setVehicleId] = useState<string>("");
  const [addVehicle, setAddVehicle] = useState(false);

  useEffect(() => {
    if (customer || newCustomer) return;
    const t = setTimeout(async () => {
      const r = await fetch(`/api/customers/search?q=${encodeURIComponent(q)}`);
      const data = await r.json();
      setResults(data.customers);
    }, 180);
    return () => clearTimeout(t);
  }, [q, customer, newCustomer]);

  const needNewVehicle = addVehicle || !customer || (customer && customer.vehicles.length === 0);

  return (
    <form action={createJobCard} className="space-y-4">
      {/* Customer */}
      <SectionCard title="Customer">
        <div className="card-pad space-y-3">
          {customer ? (
            <div className="flex items-center justify-between rounded-md border border-border bg-muted/40 px-3 py-2">
              <div>
                <p className="font-medium">{customer.name}</p>
                <p className="text-xs text-muted-fg">{customer.phone ?? customer.type}</p>
              </div>
              <input type="hidden" name="customerId" value={customer.id} />
              <button type="button" className="text-muted-fg hover:text-danger" onClick={() => { setCustomer(null); setVehicleId(""); }} aria-label="Change customer">
                <Icon.X size={16} />
              </button>
            </div>
          ) : newCustomer ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="label" htmlFor="newCustomerName">Name *</label>
                <input id="newCustomerName" name="newCustomerName" required className="input" placeholder="Customer name" />
              </div>
              <div>
                <label className="label" htmlFor="newCustomerPhone">Phone</label>
                <input id="newCustomerPhone" name="newCustomerPhone" className="input" />
              </div>
              <div>
                <label className="label" htmlFor="newCustomerType">Type</label>
                <select id="newCustomerType" name="newCustomerType" className="input">
                  <option value="individual">Individual</option>
                  <option value="business">Business (Fleet)</option>
                </select>
              </div>
              <button type="button" className="btn-ghost btn-sm justify-self-start" onClick={() => setNewCustomer(false)}>
                <Icon.Search size={14} /> Search existing instead
              </button>
            </div>
          ) : (
            <div>
              <div className="relative">
                <Icon.Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-fg" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search customer by name or phone…" className="input pl-9" />
              </div>
              <div className="mt-2 max-h-52 divide-y divide-border overflow-y-auto rounded-md border border-border">
                {results.map((c) => (
                  <button key={c.id} type="button" onClick={() => { setCustomer(c); setVehicleId(c.vehicles[0]?.id ?? ""); }} className="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-muted">
                    <span>
                      <span className="text-sm font-medium">{c.name}</span>
                      <span className="block text-xs text-muted-fg">{c.phone ?? c.type} · {c.vehicles.length} vehicle(s)</span>
                    </span>
                    {c.type === "business" && <Badge tone="info">Fleet</Badge>}
                  </button>
                ))}
                {results.length === 0 && <p className="px-3 py-3 text-center text-sm text-muted-fg">No matches</p>}
              </div>
              <button type="button" className="btn-outline btn-sm mt-2" onClick={() => setNewCustomer(true)}>
                <Icon.Plus size={14} /> New customer
              </button>
            </div>
          )}
        </div>
      </SectionCard>

      {/* Vehicle */}
      <SectionCard title="Vehicle">
        <div className="card-pad space-y-3">
          {customer && customer.vehicles.length > 0 && !addVehicle && (
            <div className="space-y-2">
              {customer.vehicles.map((v) => (
                <label key={v.id} className={`flex cursor-pointer items-center gap-3 rounded-md border px-3 py-2 ${vehicleId === v.id ? "border-primary bg-primary/5" : "border-border"}`}>
                  <input type="radio" name="vehicleId" value={v.id} checked={vehicleId === v.id} onChange={() => setVehicleId(v.id)} className="accent-[hsl(var(--primary))]" />
                  <Icon.Car size={16} className="text-muted-fg" />
                  <span className="text-sm font-medium">{v.make} {v.model} {v.year}</span>
                  <span className="tabular ml-auto text-xs text-muted-fg">{v.plateNo}</span>
                </label>
              ))}
              <button type="button" className="btn-ghost btn-sm" onClick={() => { setAddVehicle(true); setVehicleId(""); }}>
                <Icon.Plus size={14} /> Add a different vehicle
              </button>
            </div>
          )}

          {needNewVehicle && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="col-span-2 sm:col-span-1">
                <label className="label" htmlFor="newPlateNo">Plate Number *</label>
                <input id="newPlateNo" name="newPlateNo" required={needNewVehicle} className="input tabular" placeholder="ABC-1234" />
              </div>
              <div><label className="label" htmlFor="newMake">Make</label><input id="newMake" name="newMake" className="input" placeholder="Toyota" /></div>
              <div><label className="label" htmlFor="newModel">Model</label><input id="newModel" name="newModel" className="input" placeholder="Corolla" /></div>
              <div><label className="label" htmlFor="newYear">Year</label><input id="newYear" name="newYear" type="number" className="input tabular" /></div>
              <div><label className="label" htmlFor="newMileage">Mileage</label><input id="newMileage" name="newMileage" type="number" className="input tabular" /></div>
              <div><label className="label" htmlFor="newVin">VIN</label><input id="newVin" name="newVin" className="input tabular" /></div>
              {customer && customer.vehicles.length > 0 && (
                <button type="button" className="btn-ghost btn-sm col-span-2 justify-self-start sm:col-span-3" onClick={() => { setAddVehicle(false); setVehicleId(customer.vehicles[0].id); }}>
                  Use an existing vehicle instead
                </button>
              )}
            </div>
          )}
        </div>
      </SectionCard>

      {/* Job details */}
      <SectionCard title="Job Details">
        <div className="card-pad grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="complaint">Reported Complaint</label>
            <textarea id="complaint" name="complaint" rows={3} className="input" placeholder="What did the customer report?" />
          </div>
          <div>
            <label className="label" htmlFor="odometer">Odometer / Mileage</label>
            <input id="odometer" name="odometer" type="number" className="input tabular" />
          </div>
          <div>
            <label className="label" htmlFor="mechanicId">Assign Mechanic</label>
            <select id="mechanicId" name="mechanicId" className="input">
              <option value="">Unassigned</option>
              {mechanics.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </div>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" name="isEstimate" className="h-4 w-4 accent-[hsl(var(--accent))]" />
            Start as an estimate / quotation (convert to job later)
          </label>
        </div>
      </SectionCard>

      <div className="flex justify-end gap-2">
        <Link href="/jobs" className="btn-outline">Cancel</Link>
        <button type="submit" className="btn-accent"><Icon.Wrench size={16} /> Open Job Card</button>
      </div>
    </form>
  );
}
