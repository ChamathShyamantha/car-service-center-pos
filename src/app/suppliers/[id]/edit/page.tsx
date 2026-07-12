import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { SupplierForm } from "../../SupplierForm";
import { updateSupplier } from "../../actions";

export const dynamic = "force-dynamic";

export default async function EditSupplierPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supplier = await db.supplier.findUnique({ where: { id } });
  if (!supplier) notFound();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={`Edit ${supplier.name}`} subtitle="Update supplier details." />
      <SupplierForm action={updateSupplier.bind(null, supplier.id)} supplier={supplier} />
    </div>
  );
}
