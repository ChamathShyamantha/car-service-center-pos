import { PageHeader } from "@/components/ui";
import { SupplierForm } from "../SupplierForm";
import { createSupplier } from "../actions";

export default function NewSupplierPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Add Supplier" subtitle="Create a new parts supplier." />
      <SupplierForm action={createSupplier} />
    </div>
  );
}
