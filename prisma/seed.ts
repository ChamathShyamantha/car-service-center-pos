import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

/** Deterministic pseudo-random so seed runs are reproducible (no Math.random). */
let _s = 12345;
function rand() {
  _s = (_s * 1103515245 + 12345) & 0x7fffffff;
  return _s / 0x7fffffff;
}
function pick<T>(arr: T[]): T {
  return arr[Math.floor(rand() * arr.length)];
}
function daysAgo(n: number): Date {
  return new Date(Date.now() - n * 86400_000);
}

async function main() {
  console.log("Seeding AutoParts POS…");

  // Clear existing (idempotent reseed)
  await db.$transaction([
    db.payment.deleteMany(),
    db.invoiceItem.deleteMany(),
    db.jobPart.deleteMany(),
    db.jobLabor.deleteMany(),
    db.stockMovement.deleteMany(),
    db.purchaseOrderItem.deleteMany(),
    db.heldSale.deleteMany(),
    db.auditLog.deleteMany(),
  ]);
  await db.salesInvoice.deleteMany();
  await db.jobCard.deleteMany();
  await db.purchaseOrder.deleteMany();
  await db.vehicle.deleteMany();
  await db.customer.deleteMany();
  await db.product.deleteMany();
  await db.category.deleteMany();
  await db.supplier.deleteMany();
  await db.employee.deleteMany();
  await db.service.deleteMany();
  await db.counter.deleteMany();
  await db.setting.deleteMany();

  // ── Settings ──
  const settings: Record<string, string> = {
    storeName: "AutoParts & Service Center",
    address: "123 Workshop Road, Motor City, MC 45210",
    phone: "+1 555 0100",
    currency: "LKR",
    locale: "en-LK",
    taxLabel: "VAT",
    defaultTaxRate: "0",
    defaultLaborRate: "1500",
    receiptFooter: "Thank you for your business! Parts warranty as per manufacturer terms.",
  };
  await db.setting.createMany({
    data: Object.entries(settings).map(([key, value]) => ({ key, value })),
  });

  // ── Categories ──
  const catData = [
    { name: "Brakes", prefix: "BRK" },
    { name: "Filters", prefix: "FLT" },
    { name: "Engine Oil & Fluids", prefix: "OIL" },
    { name: "Batteries", prefix: "BAT" },
    { name: "Electrical", prefix: "ELC" },
    { name: "Suspension", prefix: "SUS" },
    { name: "Belts & Hoses", prefix: "BLT" },
    { name: "Lighting", prefix: "LGT" },
    { name: "Wipers", prefix: "WPR" },
    { name: "Ignition", prefix: "IGN" },
  ];
  const categories = [];
  for (const c of catData) {
    categories.push(await db.category.create({ data: c }));
  }
  const catByName = Object.fromEntries(categories.map((c) => [c.name, c]));

  // ── Suppliers ──
  const suppliers = [];
  for (const s of [
    { name: "Global Auto Distributors", phone: "+1 555 0201", paymentTerms: "Net 30", email: "sales@globalauto.com" },
    { name: "Prime Parts Wholesale", phone: "+1 555 0202", paymentTerms: "Net 15", email: "orders@primeparts.com" },
    { name: "Motorline Supplies Co.", phone: "+1 555 0203", paymentTerms: "COD", email: "hello@motorline.com" },
  ]) {
    suppliers.push(await db.supplier.create({ data: s }));
  }

  // ── Employees ──
  const employees = [];
  for (const e of [
    { name: "Alex Morgan", role: "Admin", pin: "1111", commissionRate: 0 },
    { name: "Priya Sharma", role: "Manager", pin: "2222", commissionRate: 0 },
    { name: "Sam Carter", role: "Cashier", pin: "3333", commissionRate: 0 },
    { name: "Diego Ramirez", role: "Mechanic", pin: "4444", commissionRate: 10 },
    { name: "Wei Chen", role: "Mechanic", pin: "5555", commissionRate: 12 },
    { name: "Tom Blake", role: "InventoryClerk", pin: "6666", commissionRate: 0 },
  ]) {
    employees.push(await db.employee.create({ data: e }));
  }
  const cashier = employees.find((e) => e.role === "Cashier")!;
  const mechanics = employees.filter((e) => e.role === "Mechanic");

  // ── Services (labor catalog) ──
  const services = [];
  for (const s of [
    { name: "Oil & Filter Change", flatRate: 35, estHours: 0.5 },
    { name: "Brake Pad Replacement (axle)", flatRate: 60, estHours: 1 },
    { name: "Wheel Alignment", flatRate: 50, estHours: 0.75 },
    { name: "Battery Replacement", flatRate: 20, estHours: 0.25 },
    { name: "General Diagnostic", flatRate: 45, estHours: 1 },
    { name: "AC Service", flatRate: 80, estHours: 1.5 },
    { name: "Timing Belt Replacement", flatRate: 220, estHours: 3 },
    { name: "Tyre Rotation", flatRate: 25, estHours: 0.5 },
  ]) {
    services.push(await db.service.create({ data: s }));
  }

  // ── Products ──
  const productDefs: {
    cat: string;
    name: string;
    brand: string;
    cost: number;
    retail: number;
    compat?: string;
    stock: number;
    reorder: number;
    core?: number;
  }[] = [
    { cat: "Brakes", name: "Front Brake Pad Set", brand: "Bosch", cost: 22, retail: 42, compat: "Toyota Corolla 2014-2019", stock: 34, reorder: 10 },
    { cat: "Brakes", name: "Rear Brake Pad Set", brand: "Bosch", cost: 20, retail: 38, compat: "Toyota Corolla 2014-2019", stock: 28, reorder: 10 },
    { cat: "Brakes", name: "Brake Disc Rotor 280mm", brand: "Brembo", cost: 45, retail: 78, compat: "Honda Civic 2016-2021", stock: 12, reorder: 6 },
    { cat: "Brakes", name: "Brake Fluid DOT 4 1L", brand: "Castrol", cost: 6, retail: 12, stock: 60, reorder: 20 },
    { cat: "Filters", name: "Oil Filter", brand: "Mann", cost: 4, retail: 9, compat: "Toyota / Honda 1.5-2.0L", stock: 120, reorder: 40 },
    { cat: "Filters", name: "Air Filter", brand: "K&N", cost: 12, retail: 26, compat: "Nissan Sunny 2015-2020", stock: 45, reorder: 15 },
    { cat: "Filters", name: "Cabin Air Filter", brand: "Mann", cost: 8, retail: 18, stock: 38, reorder: 12 },
    { cat: "Filters", name: "Fuel Filter", brand: "Bosch", cost: 10, retail: 22, stock: 7, reorder: 10 },
    { cat: "Engine Oil & Fluids", name: "Synthetic Engine Oil 5W-30 4L", brand: "Mobil 1", cost: 24, retail: 46, stock: 80, reorder: 25 },
    { cat: "Engine Oil & Fluids", name: "Semi-Synthetic Oil 10W-40 4L", brand: "Castrol", cost: 18, retail: 34, stock: 65, reorder: 25 },
    { cat: "Engine Oil & Fluids", name: "Coolant / Antifreeze 1L", brand: "Prestone", cost: 5, retail: 11, stock: 90, reorder: 30 },
    { cat: "Engine Oil & Fluids", name: "ATF Transmission Fluid 1L", brand: "Valvoline", cost: 7, retail: 15, stock: 40, reorder: 15 },
    { cat: "Batteries", name: "Car Battery 12V 60Ah", brand: "Amaron", cost: 60, retail: 105, stock: 18, reorder: 8, core: 15 },
    { cat: "Batteries", name: "Car Battery 12V 75Ah", brand: "Exide", cost: 78, retail: 132, stock: 9, reorder: 6, core: 15 },
    { cat: "Electrical", name: "Alternator 90A", brand: "Denso", cost: 95, retail: 168, compat: "Toyota Camry 2012-2017", stock: 5, reorder: 3, core: 30 },
    { cat: "Electrical", name: "Starter Motor", brand: "Valeo", cost: 88, retail: 155, stock: 4, reorder: 3, core: 25 },
    { cat: "Electrical", name: "Ignition Coil", brand: "NGK", cost: 18, retail: 36, stock: 30, reorder: 12 },
    { cat: "Suspension", name: "Front Shock Absorber", brand: "KYB", cost: 40, retail: 72, compat: "Honda Civic 2016-2021", stock: 16, reorder: 8 },
    { cat: "Suspension", name: "Control Arm Bushing", brand: "Moog", cost: 14, retail: 29, stock: 24, reorder: 10 },
    { cat: "Belts & Hoses", name: "Timing Belt Kit", brand: "Gates", cost: 55, retail: 98, compat: "Toyota 1.8L", stock: 11, reorder: 5 },
    { cat: "Belts & Hoses", name: "Serpentine Belt", brand: "Dayco", cost: 12, retail: 25, stock: 33, reorder: 12 },
    { cat: "Belts & Hoses", name: "Radiator Hose Upper", brand: "Gates", cost: 9, retail: 20, stock: 6, reorder: 10 },
    { cat: "Lighting", name: "Halogen Headlight Bulb H4", brand: "Philips", cost: 4, retail: 10, stock: 140, reorder: 40 },
    { cat: "Lighting", name: "LED Headlight Kit H7", brand: "Osram", cost: 28, retail: 55, stock: 22, reorder: 10 },
    { cat: "Lighting", name: "Tail Light Bulb", brand: "Philips", cost: 2, retail: 6, stock: 200, reorder: 50 },
    { cat: "Wipers", name: "Wiper Blade 22\"", brand: "Bosch", cost: 6, retail: 14, stock: 75, reorder: 25 },
    { cat: "Wipers", name: "Wiper Blade 18\"", brand: "Bosch", cost: 5, retail: 12, stock: 68, reorder: 25 },
    { cat: "Ignition", name: "Spark Plug (Iridium)", brand: "NGK", cost: 5, retail: 11, compat: "Most petrol engines", stock: 260, reorder: 80 },
    { cat: "Ignition", name: "Spark Plug (Standard)", brand: "Denso", cost: 2, retail: 5, stock: 300, reorder: 100 },
    { cat: "Ignition", name: "Distributor Cap", brand: "Bosch", cost: 14, retail: 30, stock: 3, reorder: 6 },
  ];

  const counters: Record<string, number> = {};
  const products = [];
  for (const p of productDefs) {
    const cat = catByName[p.cat];
    counters[cat.prefix] = (counters[cat.prefix] ?? 0) + 1;
    const itemCode = `${cat.prefix}-${String(counters[cat.prefix]).padStart(4, "0")}`;
    const prod = await db.product.create({
      data: {
        itemCode,
        name: p.name,
        brand: p.brand,
        categoryId: cat.id,
        partNo: `${p.brand.slice(0, 3).toUpperCase()}${Math.floor(rand() * 90000 + 10000)}`,
        oemNumbers: rand() > 0.5 ? `${Math.floor(rand() * 900000 + 100000)}, ${Math.floor(rand() * 900000 + 100000)}` : null,
        compatibility: p.compat ?? null,
        costPrice: p.cost,
        retailPrice: p.retail,
        wholesalePrice: Math.round(p.retail * 0.88 * 100) / 100,
        tradePrice: Math.round(p.retail * 0.8 * 100) / 100,
        taxRate: 0,
        qtyOnHand: p.stock,
        reorderLevel: p.reorder,
        binLocation: `${pick(["A", "B", "C", "D"])}-${Math.floor(rand() * 40 + 1)}`,
        isCore: !!p.core,
        coreCharge: p.core ?? 0,
      },
    });
    products.push(prod);
    await db.stockMovement.create({
      data: { productId: prod.id, type: "in", qty: p.stock, balance: p.stock, refType: "seed", note: "Opening stock" },
    });
  }

  // ── Customers & vehicles ──
  const custDefs = [
    { name: "John Doe", type: "individual", phone: "+1 555 1001" },
    { name: "Maria Garcia", type: "individual", phone: "+1 555 1002" },
    { name: "City Cab Fleet Ltd", type: "business", phone: "+1 555 1003", creditLimit: 5000 },
    { name: "Robert Johnson", type: "individual", phone: "+1 555 1004" },
    { name: "Fatima Al-Sayed", type: "individual", phone: "+1 555 1005" },
    { name: "Express Logistics Co", type: "business", phone: "+1 555 1006", creditLimit: 8000 },
    { name: "Kevin O'Brien", type: "individual", phone: "+1 555 1007" },
    { name: "Aisha Khan", type: "individual", phone: "+1 555 1008" },
  ];
  const vehDefs = [
    { make: "Toyota", model: "Corolla", year: 2017 },
    { make: "Honda", model: "Civic", year: 2019 },
    { make: "Nissan", model: "Sunny", year: 2016 },
    { make: "Toyota", model: "Camry", year: 2015 },
    { make: "Ford", model: "Focus", year: 2018 },
    { make: "Hyundai", model: "Elantra", year: 2020 },
    { make: "Mazda", model: "3", year: 2016 },
    { make: "Kia", model: "Cerato", year: 2019 },
  ];
  const customers = [];
  const vehicles = [];
  for (let i = 0; i < custDefs.length; i++) {
    const c = await db.customer.create({
      data: {
        ...custDefs[i],
        email: custDefs[i].name.toLowerCase().replace(/[^a-z]/g, ".").replace(/\.+/g, ".") + "@example.com",
      },
    });
    customers.push(c);
    const vcount = custDefs[i].type === "business" ? 2 : 1;
    for (let v = 0; v < vcount; v++) {
      const vd = vehDefs[(i + v) % vehDefs.length];
      const veh = await db.vehicle.create({
        data: {
          customerId: c.id,
          plateNo: `${pick(["ABC", "XYZ", "MC", "KLM", "PQR"])}-${Math.floor(rand() * 9000 + 1000)}`,
          vin: `VIN${Math.floor(rand() * 9e9 + 1e9)}`,
          make: vd.make,
          model: vd.model,
          year: vd.year,
          mileage: Math.floor(rand() * 120000 + 20000),
        },
      });
      vehicles.push(veh);
    }
  }

  // ── Counters (start after seeded documents will be assigned) ──
  let invSeq = 0;
  let jobSeq = 0;

  // ── Sample sales invoices over the last 30 days (for dashboard/reports) ──
  const methods = ["cash", "card", "bank", "wallet"];
  for (let d = 29; d >= 0; d--) {
    const salesToday = 2 + Math.floor(rand() * 5);
    for (let s = 0; s < salesToday; s++) {
      const lineCount = 1 + Math.floor(rand() * 3);
      const chosen: { prod: (typeof products)[number]; qty: number }[] = [];
      for (let l = 0; l < lineCount; l++) {
        chosen.push({ prod: pick(products), qty: 1 + Math.floor(rand() * 2) });
      }
      let subtotal = 0;
      let tax = 0;
      const itemsData = chosen.map((ch) => {
        const net = ch.qty * ch.prod.retailPrice;
        subtotal += net;
        tax += net * (ch.prod.taxRate / 100);
        return {
          kind: "part",
          productId: ch.prod.id,
          description: ch.prod.name,
          qty: ch.qty,
          unitPrice: ch.prod.retailPrice,
          discount: 0,
          taxRate: ch.prod.taxRate,
          lineTotal: Math.round(net * 100) / 100,
        };
      });
      subtotal = Math.round(subtotal * 100) / 100;
      tax = Math.round(tax * 100) / 100;
      const total = Math.round((subtotal + tax) * 100) / 100;
      const method = pick(methods);
      // Always in the past so "today's sales" / trend never include future sales
      const createdAt = new Date(Date.now() - d * 86400_000 - (s + 1) * 1500_000 - Math.floor(rand() * 3600_000));
      invSeq++;
      const withCustomer = rand() > 0.4;
      await db.salesInvoice.create({
        data: {
          invoiceNo: `INV-${String(invSeq).padStart(6, "0")}`,
          type: "sale",
          status: "paid",
          cashierId: cashier.id,
          customerId: withCustomer ? pick(customers).id : null,
          subtotal,
          tax,
          total,
          paidAmount: total,
          createdAt,
          items: { create: itemsData },
          payments: { create: { method, amount: total, createdAt } },
        },
      });
    }
  }

  // ── A few open job cards (workshop is busy right now) ──
  const openStatuses = ["Received", "Diagnosing", "AwaitingApproval", "InProgress", "Ready"];
  const complaints = [
    "Squealing noise when braking",
    "Engine warning light on",
    "Car pulls to the left",
    "Battery keeps dying overnight",
    "Due for scheduled service",
    "AC not cooling properly",
  ];
  for (let i = 0; i < 6; i++) {
    const veh = vehicles[i % vehicles.length];
    const status = openStatuses[i % openStatuses.length];
    jobSeq++;
    const mech = pick(mechanics);
    const svc = pick(services);
    const part = pick(products);
    await db.jobCard.create({
      data: {
        jobNo: `JOB-${String(jobSeq).padStart(6, "0")}`,
        vehicleId: veh.id,
        customerId: veh.customerId,
        mechanicId: mech.id,
        complaint: complaints[i % complaints.length],
        diagnosis: status === "Received" ? null : "Inspected; parts required",
        odometer: Math.floor(rand() * 120000 + 20000),
        status,
        createdAt: daysAgo(Math.floor(rand() * 5)),
        labor: {
          create: {
            serviceId: svc.id,
            mechanicId: mech.id,
            description: svc.name,
            hours: svc.estHours,
            rate: 45,
            amount: svc.flatRate,
          },
        },
        parts: {
          create: {
            productId: part.id,
            qty: 1,
            unitPrice: part.retailPrice,
            issued: false,
          },
        },
      },
    });
  }

  // ── Counters reflect what we've issued ──
  await db.counter.createMany({
    data: [
      { name: "invoice", value: invSeq },
      { name: "job", value: jobSeq },
      { name: "po", value: 0 },
      { name: "return", value: 0 },
    ],
  });

  const counts = {
    categories: categories.length,
    products: products.length,
    customers: customers.length,
    vehicles: vehicles.length,
    invoices: invSeq,
    jobCards: jobSeq,
    employees: employees.length,
    services: services.length,
  };
  console.log("Seed complete:", counts);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
