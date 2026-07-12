import Link from "next/link";
import { db } from "@/lib/db";
import { dateShort, timeAgo } from "@/lib/format";
import { PageHeader, Badge, LinkButton, EmptyState, type Tone } from "@/components/ui";
import { JOB_STATUS_LABELS, JOB_STATUS_TONE, JOB_STATUSES } from "@/lib/constants";
import { Icon } from "@/components/icons";

export const dynamic = "force-dynamic";

export default async function JobsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;

  const where: any = {};
  if (status === "open") where.status = { not: "Delivered" };
  else if (status) where.status = status;

  const [jobs, statusCounts] = await Promise.all([
    db.jobCard.findMany({
      where,
      include: { vehicle: true, customer: true, mechanic: true, _count: { select: { parts: true, labor: true } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    db.jobCard.groupBy({ by: ["status"], _count: true }),
  ]);
  const countByStatus = Object.fromEntries(statusCounts.map((c) => [c.status, c._count]));
  const openCount = JOB_STATUSES.filter((s) => s !== "Delivered").reduce((n, s) => n + (countByStatus[s] ?? 0), 0);

  return (
    <div>
      <PageHeader title="Job Cards" subtitle="Workshop work orders and their status.">
        <LinkButton href="/jobs/new" variant="accent" icon="Plus">New Job Card</LinkButton>
      </PageHeader>

      <div className="mb-4 flex flex-wrap gap-1.5">
        <Chip href="/jobs" active={!status} label="All" />
        <Chip href="/jobs?status=open" active={status === "open"} label={`Open (${openCount})`} />
        {JOB_STATUSES.map((st) => (
          <Chip key={st} href={`/jobs?status=${st}`} active={status === st} label={`${JOB_STATUS_LABELS[st]} (${countByStatus[st] ?? 0})`} />
        ))}
      </div>

      <div className="card">
        <div className="table-wrap">
          {jobs.length === 0 ? (
            <div className="card-pad">
              <EmptyState icon="Wrench" title="No job cards" hint="Open a job card when a vehicle comes in for service."
                action={<LinkButton href="/jobs/new" variant="accent" icon="Plus">New Job Card</LinkButton>} />
            </div>
          ) : (
            <table className="data">
              <thead>
                <tr>
                  <th>Job #</th>
                  <th>Vehicle</th>
                  <th>Customer</th>
                  <th>Complaint</th>
                  <th>Mechanic</th>
                  <th>Status</th>
                  <th>Opened</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((j) => (
                  <tr key={j.id}>
                    <td>
                      <Link href={`/jobs/${j.id}`} className="tabular font-medium text-accent hover:underline">{j.jobNo}</Link>
                      {j.isEstimate && <Badge tone="muted">est</Badge>}
                    </td>
                    <td>
                      <span className="flex items-center gap-1.5 font-medium">
                        <Icon.Car size={15} className="text-muted-fg" />
                        {j.vehicle.make} {j.vehicle.model}
                      </span>
                      <span className="tabular block text-xs text-muted-fg">{j.vehicle.plateNo}</span>
                    </td>
                    <td className="text-sm">{j.customer.name}</td>
                    <td className="max-w-[220px] truncate text-sm text-muted-fg">{j.complaint ?? "—"}</td>
                    <td className="text-sm">{j.mechanic?.name ?? <span className="text-muted-fg">Unassigned</span>}</td>
                    <td><Badge tone={(JOB_STATUS_TONE[j.status] as Tone) ?? "muted"}>{JOB_STATUS_LABELS[j.status]}</Badge></td>
                    <td className="whitespace-nowrap text-xs text-muted-fg" title={dateShort(j.createdAt)}>{timeAgo(j.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

function Chip({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link href={href} className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${active ? "border-primary bg-primary text-primary-fg" : "border-border bg-surface text-muted-fg hover:bg-muted"}`}>
      {label}
    </Link>
  );
}
