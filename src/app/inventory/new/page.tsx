import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { PageHeader } from "@/components/ui";
import { ProductForm } from "../ProductForm";
import { createProduct } from "../actions";

export const dynamic = "force-dynamic";

export default async function NewProductPage() {
  const [categories, settings] = await Promise.all([
    db.category.findMany({ orderBy: { name: "asc" } }),
    getSettings(),
  ]);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Add Product" subtitle="Create a new inventory item." />
      <ProductForm action={createProduct} categories={categories} defaultTaxRate={settings.defaultTaxRate} />
    </div>
  );
}
