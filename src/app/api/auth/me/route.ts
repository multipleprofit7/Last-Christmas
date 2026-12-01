import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const agg = await prisma.fileRecord.aggregate({
    where: { userId: user.id },
    _sum: { sizeBytes: true },
  });

  const usedBytes = Number(agg._sum.sizeBytes ?? 0);

  return NextResponse.json({
    user,
    storageUsedBytes: usedBytes,
  });
}
