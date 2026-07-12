import type { Prisma, PrismaClient } from "@prisma/client";

type Tx = Prisma.TransactionClient | PrismaClient;

const PREFIXES: Record<string, string> = {
  invoice: "INV",
  job: "JOB",
  po: "PO",
  return: "RET",
};

/**
 * Atomically produce a sequential, gapless document number (spec §9).
 * Must be called inside a transaction that also creates the document, so a
 * rolled-back document does not consume a number.
 */
export async function nextNumber(tx: Tx, name: keyof typeof PREFIXES): Promise<string> {
  const counter = await tx.counter.upsert({
    where: { name },
    create: { name, value: 1 },
    update: { value: { increment: 1 } },
  });
  const prefix = PREFIXES[name] ?? name.toUpperCase();
  return `${prefix}-${String(counter.value).padStart(6, "0")}`;
}
