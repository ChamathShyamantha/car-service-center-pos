import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { money, dateShort, num } from "@/lib/format";
import { PageHeader, SectionCard, Badge, type Tone } from "@/components/ui";
import { Icon } from "@/components/icons";
import { computeTotals } from "@/lib/pricing";
import { JOB_STATUS_LABELS, JOB_STATUS_TONE } from "@/lib/constants";
import { updateJobDetails, removeJobPart, removeJobLabor } from "../actions";
import { JobStatusStepper, AddPart, AddLabor, ConvertButton } from "./JobClient";

export const dynamic = "force-dynamic";

export default async function JobDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [job, services, mechanics, settings] = await Promise.all([
    db.jobCard.findUnique({
      where: { id },
      include: {
        vehicle: true,
        customer: true,
        mechanic: true,
        parts: { include: { product: true } },
        labor: { include: { mechanic: true } },
        invoice: true,
      },
    }),
    db.service.findMany({ where: { active: true }, orderBy: { name: "asc" } }),
    db.employee.findMany({ where: { active: true, role: { in: ["Mechanic", "Manager", "Admin"] } }, select: { id: true, name: true } }),
    getSettings(),
  ]);
  if (!job) notFound();

  const partsLines = job.parts.map((p) => ({ kind: "part" as const, description: p.product.name, qty: p.qty, unitPrice: p.unitPrice, discount: 0, taxRate: p.product.taxRate }));
  const laborLines = job.labor.map((l) => ({ kind: "labor" as const, description: l.description, qty: 1, unitPrice: l.amount, discount: 0, taxRate: 0 }));
  const totals = computeTotals([...partsLines, ...laborLines], 0);

  return (
    <div>
      <PageHeader
        title={`${job.jobNo}`}
        subtitle={`${job.vehicle.make ?? ""} ${job.vehicle.model ?? ""} · ${job.vehicle.plateNo} · ${job.customer.name}`}
      >
        <Badge tone={(JOB_STATUS_TONE[job.status] as Tone) ?? "muted"}>{JOB_STATUS_LABELS[job.status]}</Badge>
      </PageHeader>

      {/* Status flow */}
      <div className="card card-pad mb-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-fg">Status Flow</p>
        <JobStatusStepper jobId={job.id} current={job.status} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {/* Parts */}
          <SectionCard title="Parts Used">
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr><th>Item</th><th className="text-right">Qty</th><th className="text-right">Unit</th><th className="text-right">Total</th><th>State</th><th></th></tr>
                </thead>
                <tbody>
                  {job.parts.length === 0 && <tr><td colSpan={6} className="py-4 text-center text-muted-fg">No parts added.</td></tr>}
                  {job.parts.map((p) => (
                    <tr key={p.id}>
                      <td><span className="font-medium">{p.product.name}</span><span className="tabular block text-xs text-muted-fg">{p.product.itemCode}</span></td>
                      <td className="tabular text-right">{p.qty}</td>
                      <td className="tabular text-right">{money(p.unitPrice)}</td>
                      <td className="tabular text-right font-medium">{money(p.qty * p.unitPrice)}</td>
                      <td><Badge tone={p.issued ? "success" : "warning"}>{p.issued ? "Issued" : "Reserved"}</Badge></td>
                      <td>
                        {!job.invoice && (
                          <form action={removeJobPart.bind(null, job.id, p.id)}>
                            <button className="grid h-7 w-7 place-items-center rounded text-muted-fg hover:bg-danger/10 hover:text-danger" aria-label="Remove part"><Icon.Trash size={15} /></button>
                          </form>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!job.invoice && (
              <div className="card-pad border-t border-border">
                <AddPart jobId={job.id} />
              </div>
            )}
          </SectionCard>

          {/* Labor */}
          <SectionCard title="Labor">
            <div className="table-wrap">
              <table className="data">
                <thead><tr><th>Description</th><th>Mechanic</th><th className="text-right">Hours</th><th className="text-right">Amount</th><th></th></tr></thead>
                <tbody>
                  {job.labor.length === 0 && <tr><td colSpan={5} className="py-4 text-center text-muted-fg">No labor logged.</td></tr>}
                  {job.labor.map((l) => (
                    <tr key={l.id}>
                      <td className="font-medium">{l.description}</td>
                      <td className="text-sm text-muted-fg">{l.mechanic?.name ?? "—"}</td>
                      <td className="tabular text-right">{l.hours || "—"}</td>
                      <td className="tabular text-right font-medium">{money(l.amount)}</td>
                      <td>
                        {!job.invoice && (
                          <form action={removeJobLabor.bind(null, job.id, l.id)}>
                            <button className="grid h-7 w-7 place-items-center rounded text-muted-fg hover:bg-danger/10 hover:text-danger" aria-label="Remove labor"><Icon.Trash size={15} /></button>
                          </form>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!job.invoice && (
              <div className="card-pad border-t border-border">
                <AddLabor jobId={job.id} services={services} mechanics={mechanics} defaultRate={settings.defaultLaborRate} />
              </div>
            )}
          </SectionCard>

          {/* Diagnosis / work performed */}
          <SectionCard title="Diagnosis & Work">
            <form action={updateJobDetails.bind(null, job.id)} className="card-pad grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="label" htmlFor="complaint">Reported Complaint</label>
                <textarea id="complaint" name="complaint" rows={2} className="input" defaultValue={job.complaint ?? ""} />
              </div>
              <div>
                <label className="label" htmlFor="diagnosis">Diagnosis</label>
                <textarea id="diagnosis" name="diagnosis" rows={3} className="input" defaultValue={job.diagnosis ?? ""} />
              </div>
              <div>
                <label className="label" htmlFor="workPerformed">Work Performed</label>
                <textarea id="workPerformed" name="workPerformed" rows={3} className="input" defaultValue={job.workPerformed ?? ""} />
              </div>
              <div>
                <label className="label" htmlFor="mechanicId">Assigned Mechanic</label>
                <select id="mechanicId" name="mechanicId" className="input" defaultValue={job.mechanicId ?? ""}>
                  <option value="">Unassigned</option>
                  {mechanics.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="odometer">Odometer</label>
                <input id="odometer" name="odometer" type="number" className="input tabular" defaultValue={job.odometer ?? ""} />
              </div>
              <div className="sm:col-span-2 flex justify-end">
                <button className="btn-primary" type="submit"><Icon.Check size={16} /> Save Details</button>
              </div>
            </form>
          </SectionCard>
        </div>

        {/* Right rail */}
        <div className="space-y-4">
          <SectionCard title="Summary">
            <div className="card-pad space-y-2 text-sm">
              <Row label="Vehicle" value={`${job.vehicle.make ?? ""} ${job.vehicle.model ?? ""} ${job.vehicle.year ?? ""}`} />
              <Row label="Plate" value={job.vehicle.plateNo} mono />
              {job.vehicle.vin && <Row label="VIN" value={job.vehicle.vin} mono />}
              <Row label="Customer" value={job.customer.name} />
              <Row label="Mechanic" value={job.mechanic?.name ?? "Unassigned"} />
              <Row label="Opened" value={dateShort(job.createdAt)} />
              <div className="my-1 border-t border-border" />
              <Row label="Parts" value={money(totals.subtotal - laborLines.reduce((s, l) => s + l.unitPrice, 0))} />
              <Row label="Labor" value={money(laborLines.reduce((s, l) => s + l.unitPrice, 0))} />
              {totals.tax > 0 && <Row label="Tax" value={money(totals.tax)} muted />}
              <div className="flex items-center justify-between border-t border-border pt-2 text-base font-bold">
                <span>Total</span><span className="tabular text-accent">{money(totals.total)}</span>
              </div>
            </div>
          </SectionCard>

          <SectionCard title="Invoicing">
            <div className="card-pad">
              {job.invoice ? (
                <Link href={`/invoices/${job.invoice.id}`} className="btn-primary w-full">
                  <Icon.Receipt size={16} /> View Invoice {job.invoice.invoiceNo}
                </Link>
              ) : (
                <ConvertButton jobId={job.id} />
              )}
              <p className="mt-2 text-xs text-muted-fg">Converting issues reserved parts from stock and creates a workshop invoice.</p>
            </div>
          </SectionCard>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value, muted, mono }: { label: string; value: string; muted?: boolean; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-muted-fg">{label}</span>
      <span className={`text-right ${muted ? "text-muted-fg" : "font-medium"} ${mono ? "tabular" : ""}`}>{value}</span>
    </div>
  );
}
