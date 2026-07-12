"use client";

import { useState } from "react";
import Link from "next/link";
import { SectionCard } from "@/components/ui";

type Category = { id: string; name: string; prefix: string };
type Product = {
  id: string;
  itemCode: string;
  name: string;
  partNo: string | null;
  oemNumbers: string | null;
  brand: string | null;
  categoryId: string | null;
  compatibility: string | null;
  binLocation: string | null;
  costPrice: number;
  retailPrice: number;
  wholesalePrice: number;
  tradePrice: number;
  taxRate: number;
  reorderLevel: number;
  qtyOnHand: number;
  isCore: boolean;
  coreCharge: number;
  active: boolean;
};

export function ProductForm({
  action,
  categories,
  product,
  defaultTaxRate,
}: {
  action: (formData: FormData) => void;
  categories: Category[];
  product?: Product;
  defaultTaxRate: number;
}) {
  const isEdit = !!product;
  const [isCore, setIsCore] = useState(product?.isCore ?? false);

  return (
    <form action={action} className="space-y-4">
      <SectionCard title="Identification">
        <div className="card-pad grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="itemCode">
              Item Code {isEdit ? "" : "(leave blank to auto-generate)"}
            </label>
            <input
              id="itemCode"
              name="itemCode"
              className="input tabular"
              defaultValue={product?.itemCode ?? ""}
              placeholder="e.g. BRK-0001"
              readOnly={isEdit}
            />
            <p className="field-hint">Primary identifier — type this at the counter to add to cart.</p>
          </div>
          <div>
            <label className="label" htmlFor="categoryId">Category</label>
            <select id="categoryId" name="categoryId" className="input" defaultValue={product?.categoryId ?? ""}>
              <option value="">— None —</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.prefix})
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="name">Product Name *</label>
            <input id="name" name="name" required className="input" defaultValue={product?.name ?? ""} placeholder="Front Brake Pad Set" />
          </div>
          <div>
            <label className="label" htmlFor="brand">Brand</label>
            <input id="brand" name="brand" className="input" defaultValue={product?.brand ?? ""} placeholder="Bosch" />
          </div>
          <div>
            <label className="label" htmlFor="partNo">Part Number</label>
            <input id="partNo" name="partNo" className="input" defaultValue={product?.partNo ?? ""} />
          </div>
          <div>
            <label className="label" htmlFor="oemNumbers">OEM Cross-Reference Numbers</label>
            <input id="oemNumbers" name="oemNumbers" className="input" defaultValue={product?.oemNumbers ?? ""} placeholder="Comma separated" />
          </div>
          <div>
            <label className="label" htmlFor="compatibility">Vehicle Compatibility</label>
            <input id="compatibility" name="compatibility" className="input" defaultValue={product?.compatibility ?? ""} placeholder="Toyota Corolla 2014-2019" />
          </div>
        </div>
      </SectionCard>

      <SectionCard title="Pricing & Tax">
        <div className="card-pad grid grid-cols-2 gap-4 sm:grid-cols-3">
          <Money name="costPrice" label="Cost Price" value={product?.costPrice} />
          <Money name="retailPrice" label="Retail Price" value={product?.retailPrice} />
          <Money name="wholesalePrice" label="Wholesale Price" value={product?.wholesalePrice} />
          <Money name="tradePrice" label="Trade / Mechanic Price" value={product?.tradePrice} />
          <div>
            <label className="label" htmlFor="taxRate">Tax Rate (%)</label>
            <input id="taxRate" name="taxRate" type="number" step="0.01" className="input tabular" defaultValue={product?.taxRate ?? defaultTaxRate} />
          </div>
        </div>
      </SectionCard>

      <SectionCard title="Stock & Location">
        <div className="card-pad grid grid-cols-2 gap-4 sm:grid-cols-3">
          {!isEdit && (
            <div>
              <label className="label" htmlFor="qtyOnHand">Opening Stock</label>
              <input id="qtyOnHand" name="qtyOnHand" type="number" className="input tabular" defaultValue={0} />
            </div>
          )}
          <div>
            <label className="label" htmlFor="reorderLevel">Reorder Level</label>
            <input id="reorderLevel" name="reorderLevel" type="number" className="input tabular" defaultValue={product?.reorderLevel ?? 0} />
            <p className="field-hint">Low-stock alert triggers at or below this.</p>
          </div>
          <div>
            <label className="label" htmlFor="binLocation">Bin / Shelf Location</label>
            <input id="binLocation" name="binLocation" className="input" defaultValue={product?.binLocation ?? ""} placeholder="A-12" />
          </div>
        </div>
        <div className="card-pad border-t border-border">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="isCore" checked={isCore} onChange={(e) => setIsCore(e.target.checked)} className="h-4 w-4 accent-[hsl(var(--accent))]" />
            Core charge item (old part exchange, e.g. battery / alternator)
          </label>
          {isCore && (
            <div className="mt-3 max-w-[200px]">
              <label className="label" htmlFor="coreCharge">Core Charge Amount</label>
              <input id="coreCharge" name="coreCharge" type="number" step="0.01" className="input tabular" defaultValue={product?.coreCharge ?? 0} />
            </div>
          )}
          {isEdit && (
            <label className="mt-3 flex items-center gap-2 text-sm">
              <input type="checkbox" name="active" defaultChecked={product?.active ?? true} className="h-4 w-4 accent-[hsl(var(--accent))]" />
              Active (available for sale)
            </label>
          )}
        </div>
      </SectionCard>

      <div className="flex items-center justify-end gap-2">
        <Link href={isEdit ? `/inventory/${product!.id}` : "/inventory"} className="btn-outline">
          Cancel
        </Link>
        <button type="submit" className="btn-accent">
          {isEdit ? "Save Changes" : "Create Product"}
        </button>
      </div>
    </form>
  );
}

function Money({ name, label, value }: { name: string; label: string; value?: number }) {
  return (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <input id={name} name={name} type="number" step="0.01" min="0" className="input tabular" defaultValue={value ?? 0} />
    </div>
  );
}
