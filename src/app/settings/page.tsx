import Link from "next/link";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { dateTime } from "@/lib/format";
import { PageHeader, SectionCard, Badge } from "@/components/ui";
import { Icon } from "@/components/icons";
import { updateStoreSettings, createCategory, createService } from "./actions";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const [settings, categories, services, audit] = await Promise.all([
    getSettings(),
    db.category.findMany({ include: { _count: { select: { products: true } } }, orderBy: { name: "asc" } }),
    db.service.findMany({ orderBy: { name: "asc" } }),
    db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 15 }),
  ]);

  return (
    <div>
      <PageHeader title="Settings" subtitle="Store configuration, catalogue setup, and audit trail.">
        <Link href="/settings/employees" className="btn-outline btn-sm"><Icon.Users size={16} /> Employees</Link>
      </PageHeader>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Store settings */}
        <div className="lg:col-span-2">
          <form action={updateStoreSettings}>
            <SectionCard title="Store & Tax Settings">
              <div className="card-pad grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2"><label className="label" htmlFor="storeName">Store Name</label><input id="storeName" name="storeName" className="input" defaultValue={settings.storeName} /></div>
                <div className="sm:col-span-2"><label className="label" htmlFor="address">Address</label><input id="address" name="address" className="input" defaultValue={settings.address} /></div>
                <div><label className="label" htmlFor="phone">Phone</label><input id="phone" name="phone" className="input" defaultValue={settings.phone} /></div>
                <div><label className="label" htmlFor="currency">Currency Code</label><input id="currency" name="currency" className="input tabular" defaultValue={settings.currency} placeholder="USD" /></div>
                <div><label className="label" htmlFor="locale">Locale</label><input id="locale" name="locale" className="input tabular" defaultValue={settings.locale} placeholder="en-US" /></div>
                <div><label className="label" htmlFor="taxLabel">Tax Label</label><input id="taxLabel" name="taxLabel" className="input" defaultValue={settings.taxLabel} /></div>
                <div><label className="label" htmlFor="defaultTaxRate">Default Tax Rate (%)</label><input id="defaultTaxRate" name="defaultTaxRate" type="number" step="0.01" className="input tabular" defaultValue={settings.defaultTaxRate} /></div>
                <div><label className="label" htmlFor="defaultLaborRate">Default Labor Rate / hr</label><input id="defaultLaborRate" name="defaultLaborRate" type="number" step="0.01" className="input tabular" defaultValue={settings.defaultLaborRate} /></div>
                <div className="sm:col-span-2"><label className="label" htmlFor="receiptFooter">Receipt Footer</label><textarea id="receiptFooter" name="receiptFooter" rows={2} className="input" defaultValue={settings.receiptFooter} /></div>
              </div>
              <div className="flex justify-end border-t border-border p-4">
                <button className="btn-accent" type="submit"><Icon.Check size={16} /> Save Settings</button>
              </div>
            </SectionCard>
          </form>
        </div>

        {/* Categories */}
        <SectionCard title="Product Categories">
          <div className="table-wrap max-h-64 overflow-y-auto">
            <table className="data">
              <thead><tr><th>Name</th><th>Prefix</th><th className="text-right">Products</th></tr></thead>
              <tbody>
                {categories.map((c) => (
                  <tr key={c.id}><td className="font-medium">{c.name}</td><td className="tabular text-muted-fg">{c.prefix}</td><td className="tabular text-right text-muted-fg">{c._count.products}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <form action={createCategory} className="card-pad flex items-end gap-2 border-t border-border">
            <div className="flex-1"><label className="label">Category name</label><input name="name" required className="input" placeholder="e.g. Exhaust" /></div>
            <div className="w-24"><label className="label">Prefix</label><input name="prefix" className="input tabular" placeholder="EXH" maxLength={4} /></div>
            <button className="btn-primary" type="submit"><Icon.Plus size={16} /></button>
          </form>
        </SectionCard>

        {/* Services */}
        <SectionCard title="Service Catalogue">
          <div className="table-wrap max-h-64 overflow-y-auto">
            <table className="data">
              <thead><tr><th>Service</th><th className="text-right">Flat Rate</th><th className="text-right">Est. Hrs</th></tr></thead>
              <tbody>
                {services.map((s) => (
                  <tr key={s.id}><td className="font-medium">{s.name}</td><td className="tabular text-right">{s.flatRate}</td><td className="tabular text-right text-muted-fg">{s.estHours}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <form action={createService} className="card-pad flex items-end gap-2 border-t border-border">
            <div className="flex-1"><label className="label">Service name</label><input name="name" required className="input" placeholder="e.g. Clutch Replacement" /></div>
            <div className="w-24"><label className="label">Rate</label><input name="flatRate" type="number" step="0.01" className="input tabular" /></div>
            <div className="w-20"><label className="label">Hrs</label><input name="estHours" type="number" step="0.1" className="input tabular" /></div>
            <button className="btn-primary" type="submit"><Icon.Plus size={16} /></button>
          </form>
        </SectionCard>
      </div>

      {/* Audit trail */}
      <div className="mt-4">
        <SectionCard title="Audit Trail">
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>When</th><th>User</th><th>Action</th><th>Detail</th></tr></thead>
              <tbody>
                {audit.length === 0 && <tr><td colSpan={4} className="py-4 text-center text-muted-fg">No activity logged yet.</td></tr>}
                {audit.map((a) => (
                  <tr key={a.id}>
                    <td className="whitespace-nowrap text-xs text-muted-fg">{dateTime(a.createdAt)}</td>
                    <td className="text-sm">{a.userName ?? "system"}</td>
                    <td><Badge tone="muted">{a.action}</Badge></td>
                    <td className="text-sm text-muted-fg">{a.detail ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
