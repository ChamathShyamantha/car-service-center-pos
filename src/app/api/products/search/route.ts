import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

// Live product search for the POS terminal & job cards.
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim();
  if (!q) return NextResponse.json({ products: [], exact: null });

  const products = await db.product.findMany({
    where: {
      active: true,
      OR: [
        { itemCode: { contains: q } },
        { name: { contains: q } },
        { partNo: { contains: q } },
        { oemNumbers: { contains: q } },
        { brand: { contains: q } },
        { compatibility: { contains: q } },
      ],
    },
    select: {
      id: true,
      itemCode: true,
      name: true,
      brand: true,
      retailPrice: true,
      wholesalePrice: true,
      tradePrice: true,
      taxRate: true,
      qtyOnHand: true,
      qtyReserved: true,
      binLocation: true,
      isCore: true,
      coreCharge: true,
    },
    orderBy: { name: "asc" },
    take: 20,
  });

  // Exact item-code match enables "type code + Enter -> add instantly"
  const exact = products.find((p) => p.itemCode.toLowerCase() === q.toLowerCase()) ?? null;

  return NextResponse.json({ products, exact });
}
