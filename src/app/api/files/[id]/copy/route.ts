import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma, serializeBigInt } from "@/lib/prisma";
import { readPrivateFile, savePrivateFile } from "@/lib/storage";
import { logActivity } from "@/lib/activity";

const copySchema = z.object({
  folderId: z.string().trim().nullable().optional(),
  name: z.string().trim().min(1).max(200).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const source = await prisma.fileRecord.findFirst({
      where: { id, userId: user.id, isDeleted: false },
      include: { fileTags: true },
    });

    if (!source) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = copySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid copy request" }, { status: 400 });
    }

    const targetFolderId =
      parsed.data.folderId !== undefined ? parsed.data.folderId : source.folderId;

    if (targetFolderId) {
      const folder = await prisma.folder.findFirst({
        where: { id: targetFolderId, userId: user.id, isDeleted: false },
      });
      if (!folder) {
        return NextResponse.json(
          { error: "Target folder not found." },
          { status: 404 }
        );
      }
    }

    const agg = await prisma.fileRecord.aggregate({
      where: { userId: user.id },
      _sum: { sizeBytes: true },
    });
    const usedBytes = Number(agg._sum.sizeBytes ?? 0);
    if (usedBytes + Number(source.sizeBytes) > Number(user.storageQuotaBytes)) {
      return NextResponse.json(
        { error: "Insufficient storage quota to copy this file." },
        { status: 413 }
      );
    }

    const buf = await readPrivateFile(source.storageKey);
    const newStorageKey = await savePrivateFile(user.id, buf, source.extension);

    const baseName = source.name.replace(
      new RegExp(`\\.${source.extension}$`, "i"),
      ""
    );
    const newName =
      parsed.data.name || `${baseName} (Copy).${source.extension}`;

    const copied = await prisma.$transaction(async (tx) => {
      const row = await tx.fileRecord.create({
        data: {
          userId: user.id,
          folderId: targetFolderId,
          subjectId: source.subjectId,
          name: newName,
          originalName: source.originalName,
          extension: source.extension,
          mimeType: source.mimeType,
          sizeBytes: source.sizeBytes,
          checksumSha256: source.checksumSha256,
          storageKey: newStorageKey,
          category: source.category,
          college: source.college,
          department: source.department,
          academicYear: source.academicYear,
          semester: source.semester,
          subject: source.subject,
          labSubject: source.labSubject,
          practicalNumber: source.practicalNumber,
          assignmentNumber: source.assignmentNumber,
          experimentTitle: source.experimentTitle,
          programmingLanguage: source.programmingLanguage,
          description: source.description,
          version: 1,
        },
      });

      await tx.fileVersion.create({
        data: {
          fileId: row.id,
          userId: user.id,
          version: 1,
          sizeBytes: source.sizeBytes,
          checksumSha256: source.checksumSha256,
          storageKey: newStorageKey,
          note: `Copied from ${source.name}`,
        },
      });

      for (const ft of source.fileTags) {
        await tx.fileTag.create({
          data: { fileId: row.id, tagId: ft.tagId },
        });
      }

      return row;
    });

    await logActivity({
      userId: user.id,
      action: "COPIED",
      entityType: "FILE",
      entityId: copied.id,
      entityName: copied.name,
      details: `Copied from "${source.name}"`,
    });

    return NextResponse.json(serializeBigInt({ file: copied }), { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Failed to copy file." },
      { status: 500 }
    );
  }
}
