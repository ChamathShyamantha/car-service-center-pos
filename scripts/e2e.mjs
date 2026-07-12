import { chromium } from "playwright";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const BASE = "http://localhost:3005";
let pass = 0, fail = 0;
function check(name, cond, extra = "") {
  if (cond) { pass++; console.log(`  ✓ ${name}`); }
  else { fail++; console.log(`  ✗ ${name} ${extra}`); }
}
// Retrying visibility — receipts auto-fire window.print() which races one-shot checks.
async function visible(locator, ms = 6000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await locator.isVisible().catch(() => false)) return true;
    await new Promise((r) => setTimeout(r, 150));
  }
  return false;
}

async function main() {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.log("  [pageerror]", e.message));

  // ─────────────────────────────────────────────────────────────
  console.log("\n[1] POS checkout decrements stock & creates invoice");
  const prod = await db.product.findFirst({ where: { itemCode: "BRK-0001" } });
  const stockBefore = prod.qtyOnHand;
  const invCountBefore = await db.salesInvoice.count();

  await page.goto(`${BASE}/pos`, { waitUntil: "networkidle" });
  const search = page.getByPlaceholder(/Scan or type item code/i);
  await search.fill("BRK-0001");
  await page.waitForTimeout(600);
  await search.press("Enter"); // exact code -> add instantly
  await page.waitForTimeout(400);
  check("item added to cart", await page.getByText("Front Brake Pad Set").first().isVisible());

  await page.getByRole("button", { name: /Take Payment/i }).click();
  await page.waitForTimeout(300);
  await page.getByRole("button", { name: /Complete Sale/i }).click();
  await page.waitForURL(/\/invoices\/.+/, { timeout: 8000 });
  await page.waitForLoadState("networkidle");
  const newInvId = page.url().split("/invoices/")[1].split("?")[0];
  check("redirected to receipt", /\/invoices\//.test(page.url()));
  check("receipt heading shows", await visible(page.getByRole("heading", { name: /Sales Invoice/i }).first()));

  const prodAfter = await db.product.findFirst({ where: { itemCode: "BRK-0001" } });
  check("stock decremented by 1", prodAfter.qtyOnHand === stockBefore - 1, `(${stockBefore} -> ${prodAfter.qtyOnHand})`);
  const invCountAfter = await db.salesInvoice.count();
  check("invoice count +1", invCountAfter === invCountBefore + 1);

  const newInv = await db.salesInvoice.findUnique({ where: { id: newInvId }, include: { items: true, payments: true } });
  check("invoice has 1 item", newInv.items.length === 1);
  check("payment recorded", newInv.payments.length === 1 && newInv.payments[0].amount === newInv.total);
  check("gapless invoice number", /^INV-\d{6}$/.test(newInv.invoiceNo), newInv.invoiceNo);
  const movement = await db.stockMovement.findFirst({ where: { refType: "invoice", refId: newInv.id } });
  check("stock movement logged", !!movement && movement.qty === -1);

  // ─────────────────────────────────────────────────────────────
  console.log("\n[2] Return restocks & creates credit note");
  await page.goto(`${BASE}/pos/return?inv=${newInv.invoiceNo}`, { waitUntil: "networkidle" });
  check("original invoice found", await page.getByText(new RegExp(`Return items from ${newInv.invoiceNo}`)).isVisible());
  const qtyInput = page.locator('input[type="number"]').first();
  await qtyInput.fill("1");
  await page.waitForTimeout(200);
  await page.getByRole("button", { name: /Process Refund/i }).click();
  await page.waitForURL(/\/invoices\/.+/, { timeout: 8000 });
  await page.waitForLoadState("networkidle");
  const retInvId = page.url().split("/invoices/")[1].split("?")[0];
  check("redirected to credit note", await visible(page.getByRole("heading", { name: /Credit Note/i }).first()));
  const prodRestocked = await db.product.findFirst({ where: { itemCode: "BRK-0001" } });
  check("stock restored after return", prodRestocked.qtyOnHand === stockBefore, `(-> ${prodRestocked.qtyOnHand})`);
  const retInv = await db.salesInvoice.findUnique({ where: { id: retInvId } });
  check("return links to original", retInv.originalInvoiceId === newInv.id);
  check("gapless return number", /^RET-\d{6}$/.test(retInv.invoiceNo), retInv.invoiceNo);

  // ─────────────────────────────────────────────────────────────
  console.log("\n[3] Job card -> invoice issues reserved parts");
  const job = await db.jobCard.findFirst({ where: { status: { not: "Delivered" }, invoice: { is: null } }, include: { parts: { include: { product: true } }, labor: true } });
  if (job && job.parts.length) {
    const part = job.parts[0];
    const beforeOnHand = part.product.qtyOnHand;
    await page.goto(`${BASE}/jobs/${job.id}`, { waitUntil: "networkidle" });
    check("job page loads", await page.getByText(job.jobNo).first().isVisible());
    await page.getByRole("button", { name: /Convert to Invoice/i }).click();
    await page.waitForURL(/\/invoices\/.+/, { timeout: 8000 });
    check("job converted to invoice", /\/invoices\//.test(page.url()));
    const issuedPart = await db.jobPart.findUnique({ where: { id: part.id } });
    check("reserved part marked issued", issuedPart.issued === true);
    const prodJob = await db.product.findUnique({ where: { id: part.productId } });
    check("job part stock decremented", prodJob.qtyOnHand === beforeOnHand - part.qty, `(${beforeOnHand} -> ${prodJob.qtyOnHand})`);
    const jobInv = await db.salesInvoice.findFirst({ where: { jobCardId: job.id } });
    check("workshop invoice created", !!jobInv && jobInv.type === "job");
  } else {
    console.log("  (skipped — no open job with parts)");
  }

  // ─────────────────────────────────────────────────────────────
  console.log("\n[4] Navigation & key pages render");
  for (const [path, marker] of [
    ["/", "Dashboard"],
    ["/inventory", "Inventory"],
    ["/customers", "Customers"],
    ["/suppliers", "Suppliers"],
    ["/reports", "Net Sales"],
    ["/settings", "Store & Tax Settings"],
  ]) {
    await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
    check(`${path} renders`, await page.getByText(marker).first().isVisible());
  }

  await browser.close();
  await db.$disconnect();
  console.log(`\n──────── ${pass} passed, ${fail} failed ────────`);
  process.exit(fail ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
