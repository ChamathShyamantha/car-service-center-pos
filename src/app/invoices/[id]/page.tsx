import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { money, dateTime } from "@/lib/format";
import { PageHeader, Badge, LinkButton, type Tone } from "@/components/ui";
import { PrintButton } from "@/components/PrintButton";
import { PAYMENT_METHOD_LABELS } from "@/lib/constants";

export const dynamic = "force-dynamic";

const STATUS_TONE: Record<string, Tone> = { paid: "success", partial: "warning", unpaid: "danger" };

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [invoice, settings] = await Promise.all([
    db.salesInvoice.findUnique({
      where: { id },
      include: {
        items: true,
        payments: true,
        customer: true,
        cashier: true,
        jobCard: { include: { vehicle: true } },
        original: { select: { id: true, invoiceNo: true } },
        returns: { select: { id: true, invoiceNo: true, total: true } },
      },
    }),
    getSettings(),
  ]);
  if (!invoice) notFound();

  const isReturn = invoice.type === "return";
  const title = isReturn ? "Credit Note" : invoice.type === "job" ? "Workshop Invoice" : "Sales Invoice";
  const balance = invoice.total - invoice.paidAmount;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={`${title} · ${invoice.invoiceNo}`} subtitle={dateTime(invoice.createdAt)}>
        <Suspense>
          <PrintButton auto label="Print" />
        </Suspense>
        {!isReturn && invoice.type === "sale" && (
          <LinkButton href={`/pos/return?inv=${invoice.invoiceNo}`} variant="outline" icon="Return">
            Return
          </LinkButton>
        )}
        <LinkButton href="/pos" variant="accent" icon="Plus">New Sale</LinkButton>
      </PageHeader>

      <div className="print-area card mx-auto max-w-2xl p-6 sm:p-8">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
          <div>
            <h2 className="text-lg font-bold tracking-tight">{settings.storeName}</h2>
            <p className="text-xs text-muted-fg">{settings.address}</p>
            <p className="text-xs text-muted-fg">{settings.phone}</p>
          </div>
          <div className="text-right">
            <p className="text-sm font-semibold uppercase tracking-wide">{title}</p>
            <p className="tabular text-sm">{invoice.invoiceNo}</p>
            <Badge tone={isReturn ? "danger" : STATUS_TONE[invoice.status] ?? "muted"}>
              {isReturn ? "Refunded" : invoice.status}
            </Badge>
          </div>
        </div>

        {/* Meta */}
        <div className="grid grid-cols-2 gap-4 py-4 text-sm">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-fg">Billed To</p>
            <p className="font-medium">{invoice.customer?.name ?? "Walk-in Customer"}</p>
            {invoice.customer?.phone && <p className="text-muted-fg">{invoice.customer.phone}</p>}
            {invoice.jobCard?.vehicle && (
              <p className="text-muted-fg">
                {invoice.jobCard.vehicle.make} {invoice.jobCard.vehicle.model} · {invoice.jobCard.vehicle.plateNo}
              </p>
            )}
          </div>
          <div className="text-right">
            <p className="text-xs uppercase tracking-wide text-muted-fg">Date</p>
            <p className="tabular font-medium">{dateTime(invoice.createdAt)}</p>
            {invoice.cashier && <p className="text-muted-fg">Served by {invoice.cashier.name}</p>}
            {invoice.original && (
              <p className="text-xs text-muted-fg">Against <Link className="text-accent" href={`/invoices/${invoice.original.id}`}>{invoice.original.invoiceNo}</Link></p>
            )}
          </div>
        </div>

        {/* Lines */}
        <table className="w-full text-sm">
          <thead>
            <tr className="border-y border-border text-xs uppercase tracking-wide text-muted-fg">
              <th className="py-2 text-left font-semibold">Description</th>
              <th className="py-2 text-right font-semibold">Qty</th>
              <th className="py-2 text-right font-semibold">Price</th>
              <th className="py-2 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {invoice.items.map((it) => (
              <tr key={it.id} className="border-b border-border/60">
                <td className="py-2">
                  {it.description}
                  {it.discount > 0 && <span className="ml-1 text-xs text-muted-fg">(−{money(it.discount)})</span>}
                </td>
                <td className="tabular py-2 text-right">{it.qty}</td>
                <td className="tabular py-2 text-right">{money(it.unitPrice)}</td>
                <td className="tabular py-2 text-right font-medium">{money(it.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Totals */}
        <div className="ml-auto mt-4 w-full max-w-[240px] space-y-1.5 text-sm">
          <TotalRow label="Subtotal" value={money(invoice.subtotal)} />
          {invoice.discount > 0 && <TotalRow label="Bill discount" value={`− ${money(invoice.discount)}`} />}
          {invoice.tax > 0 && <TotalRow label={settings.taxLabel} value={money(invoice.tax)} />}
          <div className="flex justify-between border-t border-border pt-2 text-base font-bold">
            <span>Total</span>
            <span className="tabular">{money(invoice.total)}</span>
          </div>
          {invoice.payments.map((p) => (
            <TotalRow key={p.id} label={PAYMENT_METHOD_LABELS[p.method] ?? p.method} value={money(p.amount)} muted />
          ))}
          {balance > 0.001 && <TotalRow label="Balance due" value={money(balance)} />}
        </div>

        {invoice.returns.length > 0 && (
          <div className="mt-4 rounded-md bg-muted/50 p-3 text-xs">
            <p className="font-semibold">Returns against this invoice:</p>
            {invoice.returns.map((r) => (
              <Link key={r.id} href={`/invoices/${r.id}`} className="mr-3 text-accent">{r.invoiceNo} ({money(r.total)})</Link>
            ))}
          </div>
        )}

        <p className="mt-6 border-t border-border pt-4 text-center text-xs text-muted-fg">{settings.receiptFooter}</p>
      </div>
    </div>
  );
}

function TotalRow({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className={`flex justify-between ${muted ? "text-muted-fg" : ""}`}>
      <span>{label}</span>
      <span className="tabular">{value}</span>
    </div>
  );
}
