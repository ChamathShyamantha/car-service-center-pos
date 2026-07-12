"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { nextNumber } from "@/lib/numbering";
import { moveStock } from "@/lib/stock";
import { computeTotals, type CartLine } from "@/lib/pricing";
import { round2 } from "@/lib/format";
import { logAudit } from "@/lib/audit";
import { JOB_STATUSES } from "@/lib/constants";

function s(v: FormDataEntryValue | null): string | null {
  const x = String(v ?? "").trim();
  return x === "" ? null : x;
}
function iOrNull(v: FormDataEntryValue | null): number | null {
  const x = parseInt(String(v ?? ""), 10);
  return isNaN(x) ? null : x;
}

export async function createJobCard(formData: FormData) {
  let customerId = s(formData.get("customerId"));
  let vehicleId = s(formData.get("vehicleId"));

  const jobId = await db.$transaction(async (tx) => {
    // Create customer if a new one was entered
    if (!customerId) {
      const name = s(formData.get("newCustomerName"));
      if (!name) throw new Error("Select a customer or enter a new customer name.");
      const c = await tx.customer.create({
        data: { name, phone: s(formData.get("newCustomerPhone")), type: s(formData.get("newCustomerType")) ?? "individual" },
      });
      customerId = c.id;
    }

    // Create vehicle if none selected
    if (!vehicleId) {
      const plateNo = s(formData.get("newPlateNo"));
      if (!plateNo) throw new Error("Select a vehicle or enter a plate number.");
      const v = await tx.vehicle.create({
        data: {
          customerId: customerId!,
          plateNo,
          vin: s(formData.get("newVin")),
          make: s(formData.get("newMake")),
          model: s(formData.get("newModel")),
          year: iOrNull(formData.get("newYear")),
          mileage: iOrNull(formData.get("newMileage")),
        },
      });
      vehicleId = v.id;
    }

    const jobNo = await nextNumber(tx, "job");
    const job = await tx.jobCard.create({
      data: {
        jobNo,
        customerId: customerId!,
        vehicleId: vehicleId!,
        mechanicId: s(formData.get("mechanicId")),
        complaint: s(formData.get("complaint")),
        odometer: iOrNull(formData.get("odometer")),
        isEstimate: formData.get("isEstimate") === "on",
        status: "Received",
      },
    });
    return job.id;
  });

  await logAudit({ action: "CREATE_JOBCARD", entity: "jobcard", entityId: jobId });
  revalidatePath("/jobs");
  revalidatePath("/");
  redirect(`/jobs/${jobId}`);
}

export async function updateJobDetails(id: string, formData: FormData) {
  await db.jobCard.update({
    where: { id },
    data: {
      complaint: s(formData.get("complaint")),
      diagnosis: s(formData.get("diagnosis")),
      workPerformed: s(formData.get("workPerformed")),
      mechanicId: s(formData.get("mechanicId")),
      odometer: iOrNull(formData.get("odometer")),
    },
  });
  revalidatePath(`/jobs/${id}`);
}

export async function setJobStatus(id: string, status: string) {
  if (!JOB_STATUSES.includes(status as any)) return;
  await db.jobCard.update({
    where: { id },
    data: { status, ...(status === "Delivered" ? { deliveredAt: new Date() } : {}) },
  });
  await logAudit({ action: "JOB_STATUS", entity: "jobcard", entityId: id, detail: status });
  revalidatePath(`/jobs/${id}`);
  revalidatePath("/jobs");
  revalidatePath("/");
}

/** Add a part to the job and reserve stock. */
export async function addJobPart(jobId: string, formData: FormData) {
  const productId = s(formData.get("productId"));
  const qty = Math.max(1, iOrNull(formData.get("qty")) ?? 1);
  if (!productId) return;
  await db.$transaction(async (tx) => {
    const product = await tx.product.findUnique({ where: { id: productId } });
    if (!product) throw new Error("Product not found");
    // Price parts at the job customer's default tier (per-customer pricing)
    const job = await tx.jobCard.findUnique({ where: { id: jobId }, include: { customer: true } });
    const level = (job?.customer.priceLevel ?? "retailPrice") as "retailPrice" | "wholesalePrice" | "tradePrice";
    const unitPrice = product[level] ?? product.retailPrice;
    await tx.jobPart.create({
      data: { jobCardId: jobId, productId, qty, unitPrice, issued: false },
    });
    await moveStock(tx, { productId, type: "reserve", qty, refType: "jobcard", refId: jobId, note: "Reserved for job" });
  });
  revalidatePath(`/jobs/${jobId}`);
  revalidatePath("/inventory");
}

export async function removeJobPart(jobId: string, partId: string) {
  await db.$transaction(async (tx) => {
    const part = await tx.jobPart.findUnique({ where: { id: partId } });
    if (!part) return;
    // Release reservation, or add back stock if already issued
    if (part.issued) {
      await moveStock(tx, { productId: part.productId, type: "in", qty: part.qty, refType: "jobcard", refId: jobId, note: "Un-issued from job" });
    } else {
      await moveStock(tx, { productId: part.productId, type: "release", qty: part.qty, refType: "jobcard", refId: jobId, note: "Released from job" });
    }
    await tx.jobPart.delete({ where: { id: partId } });
  });
  revalidatePath(`/jobs/${jobId}`);
  revalidatePath("/inventory");
}

export async function addJobLabor(jobId: string, formData: FormData) {
  const serviceId = s(formData.get("serviceId"));
  let description = s(formData.get("description"));
  let rate = parseFloat(String(formData.get("rate") ?? "")) || 0;
  let amount = parseFloat(String(formData.get("amount") ?? "")) || 0;
  const hours = parseFloat(String(formData.get("hours") ?? "")) || 0;

  if (serviceId) {
    const svc = await db.service.findUnique({ where: { id: serviceId } });
    if (svc) {
      if (!description) description = svc.name;
      if (!amount) amount = svc.flatRate;
    }
  }
  if (!description) return;
  await db.jobLabor.create({
    data: { jobCardId: jobId, serviceId, mechanicId: s(formData.get("mechanicId")), description, hours, rate, amount: amount || round2(hours * rate) },
  });
  revalidatePath(`/jobs/${jobId}`);
}

export async function removeJobLabor(jobId: string, laborId: string) {
  await db.jobLabor.delete({ where: { id: laborId } });
  revalidatePath(`/jobs/${jobId}`);
}

/** Convert a completed job card into an invoice; issues reserved parts as sold. */
export async function convertToInvoice(jobId: string): Promise<{ ok: boolean; invoiceId?: string; error?: string }> {
  try {
    const job = await db.jobCard.findUnique({
      where: { id: jobId },
      include: { parts: { include: { product: true } }, labor: true, invoice: true },
    });
    if (!job) return { ok: false, error: "Job not found" };
    if (job.invoice) return { ok: true, invoiceId: job.invoice.id };
    if (job.parts.length === 0 && job.labor.length === 0) return { ok: false, error: "Add parts or labor before invoicing." };

    const lines: CartLine[] = [
      ...job.parts.map((p) => ({
        kind: "part" as const,
        productId: p.productId,
        description: p.product.name,
        qty: p.qty,
        unitPrice: p.unitPrice,
        discount: 0,
        taxRate: p.product.taxRate,
      })),
      ...job.labor.map((l) => ({
        kind: "labor" as const,
        serviceId: l.serviceId ?? undefined,
        description: l.description,
        qty: 1,
        unitPrice: l.amount,
        discount: 0,
        taxRate: 0,
      })),
    ];
    const totals = computeTotals(lines, 0);

    const invoiceId = await db.$transaction(async (tx) => {
      const invoiceNo = await nextNumber(tx, "invoice");
      const invoice = await tx.salesInvoice.create({
        data: {
          invoiceNo,
          type: "job",
          status: "unpaid",
          customerId: job.customerId,
          jobCardId: job.id,
          subtotal: totals.subtotal,
          tax: totals.tax,
          total: totals.total,
          paidAmount: 0,
          items: {
            create: lines.map((l) => ({
              kind: l.kind,
              productId: l.productId,
              serviceId: (l as any).serviceId,
              description: l.description,
              qty: l.qty,
              unitPrice: l.unitPrice,
              taxRate: l.taxRate,
              lineTotal: round2(l.qty * l.unitPrice - l.discount),
            })),
          },
        },
      });

      // Issue reserved parts: release reservation and reduce on-hand
      for (const p of job.parts) {
        if (!p.issued) {
          await moveStock(tx, { productId: p.productId, type: "release", qty: p.qty, refType: "jobcard", refId: job.id, note: "Issued to invoice" });
          await moveStock(tx, { productId: p.productId, type: "out", qty: -Math.abs(p.qty), refType: "invoice", refId: invoice.id, note: `Job ${job.jobNo}` });
          await tx.jobPart.update({ where: { id: p.id }, data: { issued: true } });
        }
      }
      await tx.jobCard.update({ where: { id: job.id }, data: { status: "Ready" } });
      return invoice.id;
    });

    await logAudit({ action: "JOB_INVOICE", entity: "jobcard", entityId: jobId, detail: invoiceId });
    revalidatePath(`/jobs/${jobId}`);
    revalidatePath("/invoices");
    revalidatePath("/inventory");
    return { ok: true, invoiceId };
  } catch (e: any) {
    return { ok: false, error: e?.message ?? "Failed to create invoice" };
  }
}
