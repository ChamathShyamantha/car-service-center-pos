import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim();
  const customers = await db.customer.findMany({
    where: q
      ? { OR: [{ name: { contains: q } }, { phone: { contains: q } }, { email: { contains: q } }] }
      : undefined,
    select: {
      id: true,
      name: true,
      phone: true,
      type: true,
      balance: true,
      creditLimit: true,
      priceLevel: true,
      vehicles: { select: { id: true, plateNo: true, make: true, model: true, year: true } },
    },
    orderBy: { name: "asc" },
    take: 12,
  });
  return NextResponse.json({ customers });
}
