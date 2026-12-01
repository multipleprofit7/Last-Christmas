import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma, serializeBigInt } from "@/lib/prisma";
import { ACADEMIC_CATEGORIES } from "@/lib/constants";

const quotaSchema = z.object({
  storageQuotaBytes: z
    .number()
    .int()
    .min(50 * 1024 * 1024, "Minimum quota is 50 MB")
    .max(10 * 1024 * 1024 * 1024, "Maximum configurable quota is 10 GB"),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const allFiles = await prisma.fileRecord.findMany({
    where: { userId: user.id },
    orderBy: { sizeBytes: "desc" },
    select: {
      id: true,
      name: true,
      extension: true,
      category: true,
      subject: true,
      sizeBytes: true,
      checksumSha256: true,
      isDeleted: true,
      createdAt: true,
      lastOpenedAt: true,
    },
  });

  const totalCapacity = Number(user.storageQuotaBytes);
  let usedBytes = 0;
  let trashBytes = 0;

  const categoryTotals = new Map<string, { bytes: number; count: number }>();
  for (const cat of ACADEMIC_CATEGORIES) {
    categoryTotals.set(cat.id, { bytes: 0, count: 0 });
  }

  const byChecksum = new Map<string, typeof allFiles>();

  for (const file of allFiles) {
    const size = Number(file.sizeBytes);
    usedBytes += size;
    if (file.isDeleted) {
      trashBytes += size;
    } else {
      const bucket = categoryTotals.get(file.category) || { bytes: 0, count: 0 };
      bucket.bytes += size;
      bucket.count += 1;
      categoryTotals.set(file.category, bucket);

      const list = byChecksum.get(file.checksumSha256) || [];
      list.push(file);
      byChecksum.set(file.checksumSha256, list);
    }
  }

  const duplicateGroups = Array.from(byChecksum.values())
    .filter((group) => group.length > 1)
    .map((group) => ({
      checksum: group[0].checksumSha256,
      reclaimableBytes:
        Number(group[0].sizeBytes) * (group.length - 1),
      files: group,
    }));

  const largeFiles = allFiles
    .filter((f) => !f.isDeleted)
    .slice(0, 10);

  const byCategory = ACADEMIC_CATEGORIES.map((cat) => {
    const data = categoryTotals.get(cat.id) || { bytes: 0, count: 0 };
    return {
      id: cat.id,
      label: cat.label,
      color: cat.color,
      bytes: data.bytes,
      count: data.count,
      percentage: usedBytes > 0 ? Math.round((data.bytes / usedBytes) * 100) : 0,
    };
  });

  const duplicateReclaimableBytes = duplicateGroups.reduce(
    (acc, g) => acc + g.reclaimableBytes,
    0
  );

  return NextResponse.json(
    serializeBigInt({
      capacityBytes: totalCapacity,
      usedBytes,
      availableBytes: Math.max(0, totalCapacity - usedBytes),
      usagePercent:
        totalCapacity > 0
          ? Math.min(100, Number(((usedBytes / totalCapacity) * 100).toFixed(1)))
          : 0,
      trashBytes,
      duplicateReclaimableBytes,
      byCategory,
      largeFiles,
      duplicateGroups,
    })
  );
}

export async function PATCH(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = quotaSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid storage limit" },
        { status: 400 }
      );
    }

    const updated = await prisma.profile.update({
      where: { id: user.id },
      data: { storageQuotaBytes: BigInt(parsed.data.storageQuotaBytes) },
      select: { storageQuotaBytes: true },
    });

    return NextResponse.json(serializeBigInt(updated));
  } catch {
    return NextResponse.json(
      { error: "Failed to update storage limit." },
      { status: 500 }
    );
  }
}
