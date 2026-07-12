// Dependency-free, server-rendered SVG bar chart — offline-safe, accessible.
import { money } from "@/lib/format";

export function BarChart({
  data,
  height = 180,
  format = "money",
}: {
  data: { label: string; value: number }[];
  height?: number;
  format?: "money" | "number";
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const fmt = (v: number) => (format === "money" ? money(v) : String(v));
  const total = data.reduce((s, d) => s + d.value, 0);

  if (total === 0) {
    return (
      <div className="grid h-[180px] place-items-center text-sm text-muted-fg">
        No sales data for this period yet.
      </div>
    );
  }

  // Show a subset of x-axis labels to avoid crowding on small screens
  const labelStep = Math.ceil(data.length / 10);

  return (
    <div
      className="w-full"
      role="img"
      aria-label={`Bar chart, ${data.length} points, total ${fmt(total)}`}
    >
      <div className="flex items-end gap-[3px]" style={{ height }}>
        {data.map((d, i) => {
          const h = Math.max(2, (d.value / max) * (height - 24));
          return (
            <div key={i} className="group relative flex flex-1 flex-col items-center justify-end">
              <div
                className="w-full rounded-t bg-primary/80 transition-colors hover:bg-accent"
                style={{ height: h }}
                title={`${d.label}: ${fmt(d.value)}`}
              />
              <span className="pointer-events-none absolute -top-6 hidden whitespace-nowrap rounded bg-foreground px-1.5 py-0.5 text-[10px] font-medium text-background group-hover:block">
                {fmt(d.value)}
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 flex gap-[3px]">
        {data.map((d, i) => (
          <div key={i} className="flex-1 text-center text-[9px] text-muted-fg">
            {i % labelStep === 0 ? d.label : ""}
          </div>
        ))}
      </div>
    </div>
  );
}
