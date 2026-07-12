import Link from "next/link";
import { SectionCard } from "@/components/ui";

type Supplier = { id: string; name: string; phone: string | null; email: string | null; address: string | null; paymentTerms: string | null };

export function SupplierForm({ action, supplier }: { action: (formData: FormData) => void; supplier?: Supplier }) {
  return (
    <form action={action} className="space-y-4">
      <SectionCard title="Supplier Details">
        <div className="card-pad grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><label className="label" htmlFor="name">Name *</label><input id="name" name="name" required className="input" defaultValue={supplier?.name ?? ""} /></div>
          <div><label className="label" htmlFor="phone">Phone</label><input id="phone" name="phone" className="input" defaultValue={supplier?.phone ?? ""} /></div>
          <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" className="input" defaultValue={supplier?.email ?? ""} /></div>
          <div><label className="label" htmlFor="paymentTerms">Payment Terms</label><input id="paymentTerms" name="paymentTerms" className="input" defaultValue={supplier?.paymentTerms ?? ""} placeholder="Net 30" /></div>
          <div><label className="label" htmlFor="address">Address</label><input id="address" name="address" className="input" defaultValue={supplier?.address ?? ""} /></div>
        </div>
      </SectionCard>
      <div className="flex justify-end gap-2">
        <Link href={supplier ? `/suppliers/${supplier.id}` : "/suppliers"} className="btn-outline">Cancel</Link>
        <button type="submit" className="btn-accent">{supplier ? "Save Changes" : "Create Supplier"}</button>
      </div>
    </form>
  );
}
