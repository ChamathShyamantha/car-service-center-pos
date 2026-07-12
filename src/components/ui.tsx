import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "./icons";

// ── Badge ────────────────────────────────────────────────────────────
export type Tone = "muted" | "success" | "warning" | "danger" | "info" | "primary" | "accent";

const TONE_CLASSES: Record<Tone, string> = {
  muted: "bg-muted text-muted-fg",
  success: "bg-success/12 text-success",
  warning: "bg-warning/15 text-warning",
  danger: "bg-danger/12 text-danger",
  info: "bg-info/12 text-info",
  primary: "bg-primary/10 text-primary",
  accent: "bg-accent/12 text-accent",
};

export function Badge({ tone = "muted", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`badge ${TONE_CLASSES[tone]}`}>{children}</span>;
}

// ── Page header ──────────────────────────────────────────────────────
export function PageHeader({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children?: ReactNode; // actions
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-muted-fg">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

// ── Stat card ────────────────────────────────────────────────────────
export function StatCard({
  label,
  value,
  sub,
  icon,
  tone = "primary",
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  icon?: IconName;
  tone?: Tone;
}) {
  const IconCmp = icon ? Icon[icon] : null;
  return (
    <div className="card card-pad">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-fg">{label}</p>
          <p className="mt-1.5 text-2xl font-semibold tabular tracking-tight">{value}</p>
          {sub && <p className="mt-1 text-xs text-muted-fg">{sub}</p>}
        </div>
        {IconCmp && (
          <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-md ${TONE_CLASSES[tone]}`}>
            <IconCmp size={20} />
          </div>
        )}
      </div>
    </div>
  );
}

// ── Empty state ──────────────────────────────────────────────────────
export function EmptyState({
  icon = "Search",
  title,
  hint,
  action,
}: {
  icon?: IconName;
  title: string;
  hint?: string;
  action?: ReactNode;
}) {
  const IconCmp = Icon[icon];
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border px-6 py-12 text-center">
      <div className="grid h-11 w-11 place-items-center rounded-full bg-muted text-muted-fg">
        <IconCmp size={22} />
      </div>
      <p className="font-medium">{title}</p>
      {hint && <p className="max-w-sm text-sm text-muted-fg">{hint}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

// ── Section card ─────────────────────────────────────────────────────
export function SectionCard({
  title,
  action,
  children,
  className = "",
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`card ${className}`}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
          {title && <h2 className="text-sm font-semibold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

// ── Link button ──────────────────────────────────────────────────────
export function LinkButton({
  href,
  variant = "outline",
  icon,
  children,
}: {
  href: string;
  variant?: "primary" | "accent" | "outline" | "ghost";
  icon?: IconName;
  children: ReactNode;
}) {
  const cls = {
    primary: "btn-primary",
    accent: "btn-accent",
    outline: "btn-outline",
    ghost: "btn-ghost",
  }[variant];
  const IconCmp = icon ? Icon[icon] : null;
  return (
    <Link href={href} className={cls}>
      {IconCmp && <IconCmp size={16} />}
      {children}
    </Link>
  );
}
