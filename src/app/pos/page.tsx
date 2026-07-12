import { db } from "@/lib/db";
import { PageHeader, LinkButton } from "@/components/ui";
import { PosTerminal } from "./PosTerminal";

export const dynamic = "force-dynamic";

export default async function PosPage() {
  const [employees, heldSales] = await Promise.all([
    db.employee.findMany({
      where: { active: true, role: { in: ["Cashier", "Manager", "Admin"] } },
      select: { id: true, name: true, role: true },
      orderBy: { name: "asc" },
    }),
    db.heldSale.findMany({ orderBy: { createdAt: "desc" }, take: 12 }),
  ]);

  return (
    <div>
      <PageHeader title="Counter Sale" subtitle="Fast retail checkout — type an item code and press Enter.">
        <LinkButton href="/pos/return" variant="outline" icon="Return">
          Return / Refund
        </LinkButton>
      </PageHeader>
      <PosTerminal
        employees={employees}
        heldSales={heldSales.map((h) => ({ ...h, createdAt: h.createdAt.toISOString() }))}
      />
    </div>
  );
}
