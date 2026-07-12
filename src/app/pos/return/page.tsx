import { db } from "@/lib/db";
import { PageHeader, EmptyState } from "@/components/ui";
import { SearchInput } from "@/components/SearchInput";
import { ReturnForm } from "./ReturnForm";

export const dynamic = "force-dynamic";

export default async function ReturnPage({ searchParams }: { searchParams: Promise<{ inv?: string }> }) {
  const { inv } = await searchParams;
  const term = (inv ?? "").trim();

  let invoice = null;
  if (term) {
    invoice = await db.salesInvoice.findFirst({
      where: { invoiceNo: { contains: term }, type: { in: ["sale", "job"] } },
      include: { items: true, returns: { include: { items: true } } },
      orderBy: { createdAt: "desc" },
    });
  }

  // Tally already-returned quantities per description
  const returnedByDesc = new Map<string, number>();
  if (invoice) {
    for (const r of invoice.returns) for (const it of r.items) {
      returnedByDesc.set(it.description, (returnedByDesc.get(it.description) ?? 0) + it.qty);
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Return / Refund" subtitle="Find the original invoice, then choose what to return." />
      <div className="mb-4">
        <SearchInput placeholder="Enter invoice number, e.g. INV-000042" param="inv" autoFocus />
      </div>

      {!term ? (
        <EmptyState icon="Return" title="Search for an invoice" hint="Type the invoice number printed on the customer's receipt." />
      ) : !invoice ? (
        <EmptyState icon="Search" title="No invoice found" hint={`Nothing matches “${term}”. Check the number and try again.`} />
      ) : (
        <ReturnForm
          invoiceId={invoice.id}
          invoiceNo={invoice.invoiceNo}
          items={invoice.items.map((it) => ({
            id: it.id,
            productId: it.productId,
            description: it.description,
            qty: it.qty,
            unitPrice: it.unitPrice,
            taxRate: it.taxRate,
            alreadyReturned: returnedByDesc.get(it.description) ?? 0,
          }))}
        />
      )}
    </div>
  );
}
