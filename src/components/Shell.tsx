"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon, type IconName } from "./icons";

type NavItem = { href: string; label: string; icon: IconName };

const NAV: { section: string; items: NavItem[] }[] = [
  {
    section: "Operate",
    items: [
      { href: "/", label: "Dashboard", icon: "Dashboard" },
      { href: "/pos", label: "Counter Sale", icon: "POS" },
      { href: "/jobs", label: "Job Cards", icon: "Wrench" },
    ],
  },
  {
    section: "Manage",
    items: [
      { href: "/inventory", label: "Inventory", icon: "Inventory" },
      { href: "/customers", label: "Customers", icon: "Users" },
      { href: "/suppliers", label: "Suppliers", icon: "Truck" },
      { href: "/invoices", label: "Invoices", icon: "Receipt" },
    ],
  },
  {
    section: "Insight",
    items: [
      { href: "/reports", label: "Reports", icon: "Report" },
      { href: "/settings", label: "Settings", icon: "Settings" },
    ],
  },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(href + "/");
}

function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    setDark(document.documentElement.getAttribute("data-theme") === "dark");
  }, []);
  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.setAttribute("data-theme", next ? "dark" : "light");
    try {
      localStorage.setItem("theme", next ? "dark" : "light");
    } catch {}
  }
  const IconCmp = dark ? Icon.Sun : Icon.Moon;
  return (
    <button
      onClick={toggle}
      className="btn-ghost h-9 w-9 !px-0"
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title="Toggle theme"
    >
      <IconCmp size={18} />
    </button>
  );
}

export function Shell({ storeName, children }: { storeName: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Close mobile drawer on navigation
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const nav = (
    <nav className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4">
      {NAV.map((group) => (
        <div key={group.section}>
          <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-fg/70">
            {group.section}
          </p>
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const active = isActive(pathname, item.href);
              const IconCmp = Icon[item.icon];
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                      active
                        ? "bg-primary text-primary-fg shadow-soft"
                        : "text-muted-fg hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    <IconCmp size={18} />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  const brand = (
    <Link href="/" className="flex items-center gap-2.5 px-4 py-4">
      <span className="grid h-9 w-9 place-items-center rounded-md bg-accent text-accent-fg shadow-soft">
        <Icon.Wrench size={20} />
      </span>
      <span className="leading-tight">
        <span className="block text-sm font-bold tracking-tight">AutoParts</span>
        <span className="block text-[11px] text-muted-fg">POS &amp; Service</span>
      </span>
    </Link>
  );

  return (
    <div className="flex min-h-dvh">
      {/* Desktop sidebar (≥1024px per adaptive-navigation rule) */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-border bg-surface lg:flex">
        {brand}
        {nav}
        <div className="border-t border-border px-4 py-3 text-[11px] text-muted-fg">
          <p className="truncate font-medium text-foreground">{storeName}</p>
          <p>Terminal 1 · Offline-ready</p>
        </div>
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true">
          <button
            className="absolute inset-0 bg-black/50 animate-fade-in"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
          />
          <div className="absolute left-0 top-0 flex h-full w-64 flex-col border-r border-border bg-surface animate-slide-in">
            {brand}
            {nav}
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-surface/90 px-4 backdrop-blur supports-[backdrop-filter]:bg-surface/70">
          <button
            className="btn-ghost h-9 w-9 !px-0 lg:hidden"
            aria-label="Open menu"
            onClick={() => setOpen(true)}
          >
            <Icon.Menu size={20} />
          </button>
          <div className="flex-1" />
          <Link href="/pos" className="btn-accent btn-sm">
            <Icon.Plus size={16} /> New Sale
          </Link>
          <Link href="/jobs/new" className="btn-outline btn-sm">
            <Icon.Wrench size={16} /> New Job
          </Link>
          <ThemeToggle />
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-5 sm:px-6 sm:py-6">{children}</main>
      </div>
    </div>
  );
}
