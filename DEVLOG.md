# Development Log — AutoParts POS & Service Management

A running record of how the system was built and changed. Newest entries first.

---

## 2026-07-12 — Localisation & pricing changes

**Currency → LKR (Sri Lankan Rupee)**
- Default currency changed `USD → LKR`, locale `en-US → en-LK` in `src/lib/format.ts`, `src/lib/settings.ts`, and the seed.
- Live database updated non-destructively (existing sales/jobs preserved): `currency=LKR`, `locale=en-LK`.
- Money now formats in LKR everywhere — server pages **and** the client-side POS cart.

**VAT removed from invoices**
- Default tax rate set to `0`; all existing products zeroed to `taxRate = 0`.
- Tax lines are now **hidden** on the POS bill, printed receipts, and job-card summaries when tax is `0` (no more `LKR 0.00` clutter).
- Tax capability is retained in the data model — a per-product tax rate can be set again later if the law requires it.

**Per-customer pricing**
- Added `Customer.priceLevel` (`retailPrice | wholesalePrice | tradePrice`) — schema change applied via `prisma db push`.
- Editable on the customer form ("Default Price Level").
- **POS**: attaching a customer now auto-applies their price tier to parts (re-prices non-overridden lines); the cashier can still override any line manually.
- **Job cards**: parts added to a job are priced at the job customer's tier.
- Existing business/fleet customers defaulted to **trade** pricing.
- Default labor rate raised to `1500` (LKR-scale).

_Verification: `tsc --noEmit` clean; changes applied to live DB without data loss._

---

## 2026-07-12 — Initial build (MVP + supporting modules)

Built the full system from `car-parts-pos-system.md`.

**Stack chosen:** Next.js 15 (App Router, Server Actions) · TypeScript · Prisma + SQLite (offline, zero-setup) · Tailwind. UI from the `ui-ux-pro-max` design skill — "Soft UI Evolution" (slate + action-red, Fira Sans/Code, light+dark).

**Modules delivered:**
- Foundation — Prisma schema (full §5 model + stock ledger, counters, audit), design tokens, app shell/nav, shared UI.
- Inventory (MVP 1) — catalogue, auto item codes, stock levels, movement ledger, adjustments.
- Counter POS (MVP 2) — instant item-code entry, discounts, price levels, split payments, hold/resume, receipts, returns.
- Job Cards (MVP 3) — status flow, reserved→issued parts, labor, estimate→job→invoice.
- Customers & Vehicles (MVP 4) — accounts, credit, histories.
- Dashboard & Reports (MVP 5 & 6) — KPIs, trend chart, Z-report, category/profit/valuation/aging.
- Suppliers & Purchasing, Employees/roles, Settings, Audit trail.

**Cross-cutting:** gapless invoice/job/PO numbering, stock ledger kept in lock-step with on-hand levels, audit logging on financial actions.

**Verification:**
- Production build type-checks across all 25 routes.
- Playwright end-to-end suite (`npm run e2e`) drives a real browser through checkout, returns, and job→invoice, asserting DB consistency after each — **25/25 pass**.
- Fixed a seed bug found during verification (invoices were being dated into the future, polluting "today's sales").
