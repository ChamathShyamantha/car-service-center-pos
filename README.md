# AutoParts POS & Service Management System

A single system for a business that both **sells car parts** (counter retail) and **runs a workshop** (mechanic jobs, repairs, service). Built to the specification in [`car-parts-pos-system.md`](./car-parts-pos-system.md).

Full-stack, offline-capable, zero external services — one command to run.

---

## Tech Stack

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js 15** (App Router, RSC + Server Actions) | One process for UI + API |
| Language | **TypeScript** (strict) | Type-safe end to end |
| Database | **SQLite** via **Prisma** | Fully offline, no DB server to install |
| Styling | **Tailwind CSS** + CSS-variable design tokens | Light/dark theming |
| Fonts | Fira Sans + Fira Code (self-hosted via `next/font`) | Tabular figures for money; works offline |

The UI follows a **"Soft UI Evolution"** design system (slate primary + action-red accent) generated with the `ui-ux-pro-max` design-intelligence skill — semantic color tokens, WCAG-AA contrast, full light & dark modes, SVG icons (no emoji), visible focus rings, and tabular figures on every money/quantity column.

## Quick Start

```bash
npm install          # install dependencies
npm run setup        # generate Prisma client, create + seed the SQLite DB
npm run dev          # start the app at http://localhost:3000
```

`npm run setup` seeds a realistic demo dataset: 10 categories, 30 parts, 8 customers, vehicles, suppliers, employees, a service catalogue, ~130 historical invoices, and open job cards — so the dashboard and reports have data immediately.

### Useful scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Dev server (hot reload) |
| `npm run build` / `npm start` | Production build / serve |
| `npm run db:seed` | Re-seed demo data |
| `npm run db:reset` | Wipe + recreate + re-seed the database |
| `npm run db:studio` | Open Prisma Studio to browse the DB |
| `npm run e2e` | Run the Playwright end-to-end flow tests (needs the app running on `:3005`) |

## Features

Implements the full MVP scope (§10 of the spec) plus the supporting modules:

- **Dashboard** — today's sales, avg bill, cars in workshop, low-stock alerts, 30-day sales trend, workshop status, top items & services, mechanic performance, receivables/payables, dead-stock.
- **Counter POS** — fast search by item code / name / part # / OEM / vehicle; type an item code + **Enter** to add instantly; per-item & per-bill discounts, tax, three price levels (retail / wholesale / trade), price override; **split payments** (cash/card/bank/wallet/on-account); **hold & resume** sales; printable receipt; **returns/refunds** linked to the original invoice (auto-restock).
- **Job Cards / Workshop** — work orders with vehicle + complaint/diagnosis/work; status flow *Received → Diagnosing → Awaiting Approval → In Progress → Ready → Delivered*; parts pulled from stock (**reserved**, then **issued** on invoicing); labor from a service catalogue; **estimate → job → invoice** conversion.
- **Inventory** — products with item code (primary id, auto-generated per category prefix), part #, OEM refs, compatibility, cost/retail/wholesale/trade prices, tax, reorder level, bin location, core-charge handling; real-time on-hand & reserved stock; stock adjustments with a full **movement ledger**.
- **Customers & Vehicles** — individual & fleet accounts, credit limits & balances, linked vehicles, full purchase + service history, credit settlement.
- **Suppliers & Purchasing** — supplier accounts & payables, **purchase orders → goods received (GRN)** that restock inventory and update cost.
- **Reports** — daily/period sales, by payment method, by cashier, by category, parts-vs-service split, profit margin (COGS), inventory valuation, tax report, customer receivables. Printable.
- **Employees & Access** — roles (Admin/Manager/Cashier/Mechanic/Inventory Clerk), commission rates.
- **System** — sequential **gapless** invoice/job/PO numbering (tax compliance), **audit trail** on financial actions, configurable store/tax/currency settings, light/dark theme.

## Verification

`scripts/e2e.mjs` drives a real headless browser through the critical money-handling flows and asserts database consistency after each:

- POS checkout → stock decrements, invoice + payment + stock movement created, gapless number
- Return → stock restocked, credit note linked to original
- Job card → invoice → reserved parts issued from stock

All 25 checks pass. The production build type-checks cleanly across all routes.

## Project Structure

```
prisma/
  schema.prisma      # full data model (§5 of the spec, extended)
  seed.ts            # demo data
src/
  app/               # routes: dashboard, pos, jobs, inventory, customers,
                     #         suppliers, invoices, reports, settings + APIs
  components/        # shell/nav, shared UI, icons, chart, search
  lib/               # db, pricing, stock ledger, numbering, audit, reports, settings
design-system/       # persisted design tokens (MASTER.md)
scripts/             # e2e tests & screenshot helpers
```
