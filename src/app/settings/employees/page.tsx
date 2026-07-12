import { db } from "@/lib/db";
import { num } from "@/lib/format";
import { PageHeader, SectionCard, Badge, LinkButton } from "@/components/ui";
import { Icon } from "@/components/icons";
import { EMPLOYEE_ROLES } from "@/lib/constants";
import { createEmployee, toggleEmployee } from "../actions";

export const dynamic = "force-dynamic";

const ROLE_TONE: Record<string, any> = {
  Admin: "accent", Manager: "info", Cashier: "primary", Mechanic: "success", InventoryClerk: "muted",
};

export default async function EmployeesPage() {
  const employees = await db.employee.findMany({ orderBy: [{ active: "desc" }, { name: "asc" }] });

  return (
    <div>
      <PageHeader title="Employees & Access" subtitle={`${num(employees.length)} staff · role-based permissions`}>
        <LinkButton href="/settings" variant="outline" icon="Settings">Back to Settings</LinkButton>
      </PageHeader>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SectionCard title="Staff">
            <div className="table-wrap">
              <table className="data">
                <thead><tr><th>Name</th><th>Role</th><th>Phone</th><th className="text-right">Commission</th><th>Status</th><th></th></tr></thead>
                <tbody>
                  {employees.map((e) => (
                    <tr key={e.id}>
                      <td className="font-medium">{e.name}</td>
                      <td><Badge tone={ROLE_TONE[e.role] ?? "muted"}>{e.role}</Badge></td>
                      <td className="tabular text-sm text-muted-fg">{e.phone ?? "—"}</td>
                      <td className="tabular text-right text-muted-fg">{e.commissionRate ? `${e.commissionRate}%` : "—"}</td>
                      <td>{e.active ? <Badge tone="success">Active</Badge> : <Badge tone="muted">Inactive</Badge>}</td>
                      <td>
                        <form action={toggleEmployee.bind(null, e.id, !e.active)}>
                          <button className="btn-ghost btn-sm">{e.active ? "Deactivate" : "Activate"}</button>
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </div>

        <SectionCard title="Add Employee">
          <form action={createEmployee} className="card-pad space-y-3">
            <div><label className="label" htmlFor="name">Name *</label><input id="name" name="name" required className="input" /></div>
            <div>
              <label className="label" htmlFor="role">Role</label>
              <select id="role" name="role" className="input" defaultValue="Cashier">
                {EMPLOYEE_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            <div><label className="label" htmlFor="phone">Phone</label><input id="phone" name="phone" className="input" /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><label className="label" htmlFor="pin">Login PIN</label><input id="pin" name="pin" className="input tabular" maxLength={6} /></div>
              <div><label className="label" htmlFor="commissionRate">Commission %</label><input id="commissionRate" name="commissionRate" type="number" step="0.1" className="input tabular" defaultValue={0} /></div>
            </div>
            <button className="btn-accent w-full" type="submit"><Icon.Plus size={16} /> Add Employee</button>
          </form>
        </SectionCard>
      </div>

      <p className="mt-4 rounded-md border border-border bg-surface p-3 text-xs text-muted-fg">
        <strong>Roles:</strong> Admin (full access incl. profit reports), Manager (discounts &amp; overrides), Cashier (counter sales),
        Mechanic (job cards &amp; labor, earns commission), Inventory Clerk (stock &amp; purchasing).
      </p>
    </div>
  );
}
