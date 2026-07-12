import Link from "next/link";
import { SectionCard } from "@/components/ui";

type Customer = {
  id: string;
  name: string;
  type: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  creditLimit: number;
  priceLevel: string;
  notes: string | null;
};

export function CustomerForm({
  action,
  customer,
}: {
  action: (formData: FormData) => void;
  customer?: Customer;
}) {
  const isEdit = !!customer;
  return (
    <form action={action} className="space-y-4">
      <SectionCard title="Customer Details">
        <div className="card-pad grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="name">Name *</label>
            <input id="name" name="name" required className="input" defaultValue={customer?.name ?? ""} placeholder="Full name or business name" />
          </div>
          <div>
            <label className="label" htmlFor="type">Account Type</label>
            <select id="type" name="type" className="input" defaultValue={customer?.type ?? "individual"}>
              <option value="individual">Individual</option>
              <option value="business">Business / Fleet</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="phone">Phone</label>
            <input id="phone" name="phone" className="input" defaultValue={customer?.phone ?? ""} />
          </div>
          <div>
            <label className="label" htmlFor="email">Email</label>
            <input id="email" name="email" type="email" className="input" defaultValue={customer?.email ?? ""} />
          </div>
          <div>
            <label className="label" htmlFor="priceLevel">Default Price Level</label>
            <select id="priceLevel" name="priceLevel" className="input" defaultValue={customer?.priceLevel ?? "retailPrice"}>
              <option value="retailPrice">Retail</option>
              <option value="wholesalePrice">Wholesale</option>
              <option value="tradePrice">Trade / Mechanic</option>
            </select>
            <p className="field-hint">Auto-applied to parts at the counter for this customer.</p>
          </div>
          <div>
            <label className="label" htmlFor="creditLimit">Credit Limit</label>
            <input id="creditLimit" name="creditLimit" type="number" step="0.01" className="input tabular" defaultValue={customer?.creditLimit ?? 0} />
            <p className="field-hint">Max outstanding balance allowed on account.</p>
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="address">Address</label>
            <input id="address" name="address" className="input" defaultValue={customer?.address ?? ""} />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="notes">Notes</label>
            <textarea id="notes" name="notes" rows={2} className="input" defaultValue={customer?.notes ?? ""} />
          </div>
        </div>
      </SectionCard>
      <div className="flex justify-end gap-2">
        <Link href={isEdit ? `/customers/${customer!.id}` : "/customers"} className="btn-outline">Cancel</Link>
        <button type="submit" className="btn-accent">{isEdit ? "Save Changes" : "Create Customer"}</button>
      </div>
    </form>
  );
}
