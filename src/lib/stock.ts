import type { Prisma } from "@prisma/client";

type Tx = Prisma.TransactionClient;

/**
 * Apply a stock change and record a StockMovement in one place so on-hand
 * levels and the movement ledger never drift apart. Runs inside a transaction.
 *
 * type semantics:
 *   in / out / adjust -> change qtyOnHand by `qty` (signed)
 *   reserve           -> increase qtyReserved (parts allocated to a job)
 *   release           -> decrease qtyReserved
 */
export async function moveStock(
  tx: Tx,
  args: {
    productId: string;
    type: "in" | "out" | "adjust" | "reserve" | "release";
    qty: number; // signed for in/out/adjust; positive magnitude for reserve/release
    refType?: string;
    refId?: string;
    note?: string;
    userName?: string;
  },
) {
  const product = await tx.product.findUnique({ where: { id: args.productId } });
  if (!product) throw new Error(`Product ${args.productId} not found`);

  let qtyOnHand = product.qtyOnHand;
  let qtyReserved = product.qtyReserved;

  if (args.type === "reserve") {
    qtyReserved += Math.abs(args.qty);
  } else if (args.type === "release") {
    qtyReserved = Math.max(0, qtyReserved - Math.abs(args.qty));
  } else {
    qtyOnHand += args.qty;
  }

  await tx.product.update({
    where: { id: args.productId },
    data: { qtyOnHand, qtyReserved },
  });

  await tx.stockMovement.create({
    data: {
      productId: args.productId,
      type: args.type,
      qty: args.qty,
      balance: qtyOnHand,
      refType: args.refType,
      refId: args.refId,
      note: args.note,
      userName: args.userName,
    },
  });

  return { qtyOnHand, qtyReserved };
}
