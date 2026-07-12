# AutoParts POS & Service Management System

Base specification document for a Point of Sale system built for a company that sells car parts and provides mechanic / repair services.

---

## 1. Overview

A single system that handles two revenue streams:

1. **Retail sales** of car parts and accessories (counter sales, walk-ins, phone orders).
2. **Workshop services** (mechanic jobs, repairs, maintenance, diagnostics) where labor and parts are billed together.

The system should work on a desktop terminal at the sales counter, with optional tablet access for mechanics in the workshop.

---

## 2. Core Modules

### 2.1 Point of Sale (Counter Sales)

- Fast product search by **item code**, name, part number, OEM number, or vehicle compatibility.
- Typing an exact item code adds the item to the cart instantly (Enter key), no scanner needed.
- Cart with quantity, discounts (per item and per bill), and tax handling.
- Multiple payment methods: cash, card, bank transfer, mobile wallet, split payments.
- Hold / resume sale (park a bill while serving another customer).
- Returns and refunds with reason codes, linked to the original invoice.
- Printable and email/SMS receipts.
- Price levels: retail price, wholesale price, mechanic/trade price.
- Quick-sell grid for fast-moving items (oils, filters, bulbs, wipers).

### 2.2 Service & Workshop Management

- **Job cards / work orders** with:
  - Customer and vehicle details (plate number, VIN, make, model, year, mileage).
  - Reported complaint, mechanic diagnosis, and work performed.
  - Assigned mechanic(s).
  - Status flow: Received → Diagnosing → Awaiting Approval → In Progress → Ready → Delivered.
- Parts used on a job pull stock directly from inventory.
- Labor charges: flat rate per service type or hourly rate per mechanic.
- Estimates / quotations that convert to job cards, then to invoices.
- Service history per vehicle (very useful for repeat customers).
- Service reminders (next oil change by date or mileage) via SMS/email.
- Bay/lift scheduling and appointment booking calendar.

### 2.3 Inventory Management

- Products with: **item code (unique, primary identifier)**, part number, OEM cross-reference numbers, brand, category, compatible vehicles, location/bin, cost price, selling prices, tax rate, images.
- Item codes can be auto-generated (e.g. `BRK-0001` per category prefix) or entered manually.
- Real-time stock levels with reserved stock (parts allocated to open job cards).
- Low-stock alerts and reorder points per item.
- Purchase orders to suppliers, goods received notes, and cost tracking.
- Multiple warehouses / store locations (optional, phase 2).
- Stock adjustments and stock-take (physical count) with variance report.
- Batch/serial tracking for items like batteries (warranty tracking).
- Core charge handling (old part exchange, e.g. batteries, alternators).

### 2.4 Customer Management (CRM)

- Customer profiles: individual and business (fleet) accounts.
- Vehicles linked to each customer.
- Credit accounts with credit limits, outstanding balance, and statements.
- Purchase and service history.
- Loyalty points or discount tiers (optional).

### 2.5 Supplier Management

- Supplier profiles with contact info and payment terms.
- Purchase history and outstanding payables.
- Supplier price comparison per part (buy from the cheapest reliable source).

### 2.6 Employees & Access Control

- Roles: Admin, Manager, Cashier, Mechanic, Inventory Clerk.
- Role-based permissions (e.g. only Manager can give discounts above X%, only Admin sees profit reports).
- Mechanic commission tracking (percentage of labor or per job).
- Shift open/close with cash drawer reconciliation.
- Activity log / audit trail (who voided a bill, who edited a price).

---

## 3. Dashboard & Analytics (Home Screen)

The main dashboard should show at a glance:

- **Top selling items** (today / this week / this month), by quantity and by revenue.
- **Top services** performed this month.
- Today's sales total, number of invoices, and average bill value.
- Open job cards and their statuses (how many cars in the workshop right now).
- Low stock alerts (items below reorder point).
- Dead stock report (items not sold in 90+ days).
- Outstanding customer credit and supplier payables.
- Sales trend chart (last 30 days).
- Mechanic performance (jobs completed, labor revenue per mechanic).

---

## 4. Reports

- Daily sales summary (Z report) per cashier and per terminal.
- Sales by category, brand, item, and customer.
- Profit margin report (needs cost price tracking).
- Inventory valuation report.
- Fast movers vs slow movers.
- Service revenue vs parts revenue split.
- Tax/VAT report for filing.
- Customer statement and aging report (30/60/90 days).

---

## 5. Suggested Data Model (High Level)

```
customers (id, name, type, phone, email, credit_limit, balance)
vehicles (id, customer_id, plate_no, vin, make, model, year, mileage)
products (id, item_code UNIQUE, part_no, oem_numbers[], name, brand, category_id,
          cost_price, retail_price, trade_price, tax_rate, reorder_level, bin_location)
stock (product_id, warehouse_id, qty_on_hand, qty_reserved)
suppliers (id, name, phone, payment_terms, balance)
purchase_orders (id, supplier_id, status, date) + purchase_order_items
sales_invoices (id, customer_id, cashier_id, date, subtotal, discount, tax, total,
                payment_status) + invoice_items
payments (id, invoice_id, method, amount, date)
job_cards (id, vehicle_id, customer_id, mechanic_id, complaint, diagnosis,
           status, created_at, delivered_at) + job_parts + job_labor
services (id, name, flat_rate, est_hours)   -- service catalog
employees (id, name, role, commission_rate)
audit_log (id, user_id, action, entity, timestamp)
```

---

## 6. Key Workflows

### Counter Sale
Type item code or search item → add to cart → apply discount if allowed → select customer (or walk-in) → take payment → print receipt → stock reduces automatically.

### Workshop Job
Customer arrives → create/select vehicle → open job card with complaint → mechanic diagnoses → estimate sent to customer → approval → parts issued from stock (reserved) → labor logged → job completed → job card converts to invoice → payment → vehicle delivered → service reminder scheduled.

### Restocking
Low stock alert → create PO → send to supplier → receive goods (GRN) → costs updated → stock increases.

---

## 7. Suggested Tech Stack (Pick One Path)

| Layer | Option A (Web) | Option B (Desktop) |
|---|---|---|
| Frontend | React / Next.js | Electron + React |
| Backend | Node.js (NestJS) or Laravel | Same, local server |
| Database | PostgreSQL | PostgreSQL or SQLite |
| Offline | PWA with local cache | Fully offline, sync later |
| Printing | Browser print (A4 invoices, receipt-style CSS) | Same |

Notes:
- No barcode hardware needed. All item entry is done by typing the item code or searching.
- Offline capability matters for a POS. The counter must keep selling even if internet drops.
- Receipts and invoices can be plain browser-printed pages. Thermal printer support can be added later if ever needed.

---

## 8. Upgrades / Phase 2 Ideas

- **Vehicle compatibility lookup**: search parts by entering the car (e.g. "Toyota Corolla 2018 brake pads").
- WhatsApp/SMS integration for job status updates ("Your car is ready").
- Customer portal to view service history and approve estimates online.
- E-commerce storefront synced with the same inventory.
- AI-assisted reorder suggestions based on sales velocity and seasonality.
- Photo attachments on job cards (before/after, damage documentation).
- Digital vehicle inspection checklist with pass/warn/fail per item.
- Multi-branch support with central reporting.
- Accounting integration (QuickBooks, Xero) or a built-in ledger.

---

## 9. Non-Functional Requirements

- Sale completion in under 30 seconds for a typical counter transaction.
- Role-based security, hashed passwords, session timeout.
- Daily automated database backup.
- Audit trail on all financial actions (voids, refunds, price overrides).
- Receipt/invoice numbering that is sequential and gapless (tax compliance).
- Localizable currency, tax rules, and date formats.

---

## 10. MVP Scope (Build This First)

1. Product catalog + inventory with stock levels.
2. Counter POS: search, cart, payment, receipt, returns.
3. Basic job cards with parts + labor, converting to invoices.
4. Customers and vehicles.
5. Dashboard: today's sales, top selling items, low stock alerts.
6. Daily sales report.

Everything else layers on top of this foundation.
