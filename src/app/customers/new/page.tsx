import { PageHeader } from "@/components/ui";
import { CustomerForm } from "../CustomerForm";
import { createCustomer } from "../actions";

export default function NewCustomerPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Add Customer" subtitle="Create a new customer or fleet account." />
      <CustomerForm action={createCustomer} />
    </div>
  );
}
