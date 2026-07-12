import { db } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { NewJobForm } from "./NewJobForm";

export const dynamic = "force-dynamic";

export default async function NewJobPage() {
  const mechanics = await db.employee.findMany({
    where: { active: true, role: { in: ["Mechanic", "Manager", "Admin"] } },
    select: { id: true, name: true, role: true },
    orderBy: { name: "asc" },
  });

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="New Job Card" subtitle="Open a workshop work order for a vehicle." />
      <NewJobForm mechanics={mechanics} />
    </div>
  );
}
