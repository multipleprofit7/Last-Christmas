import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma, serializeBigInt } from "@/lib/prisma";
import { validateUploadedBuffer } from "@/lib/file-validation";
import { savePrivateFile } from "@/lib/storage";
import { suggestCategoryFromExtension } from "@/lib/constants";
import { logActivity } from "@/lib/activity";

const pasteSchema = z.object({
  fileName: z.string().trim().min(1, "File name is required").max(160),
  content: z.string().min(1, "Code or text content cannot be empty"),
  folderId: z.string().trim().nullable().optional(),
  category: z.string().trim().optional(),
  subject: z.string().trim().max(120).optional(),
  practicalNumber: z.string().trim().max(40).optional(),
  assignmentNumber: z.string().trim().max(40).optional(),
  programmingLanguage: z.string().trim().max(60).optional(),
  description: z.string().trim().max(2000).optional(),
  tags: z.string().trim().optional(),
});

const LANG_TO_EXT: Record<string, string> = {
  Python: "py",
  C: "c",
  "C++": "cpp",
  Java: "java",
  JavaScript: "js",
  HTML: "html",
  CSS: "css",
  SQL: "sql",
  Assembly: "asm",
  "Jupyter Notebook": "ipynb",
};

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = pasteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    let resolvedFileName = data.fileName.trim();
    if (!resolvedFileName.includes(".")) {
      const fallbackExt =
        (data.programmingLanguage && LANG_TO_EXT[data.programmingLanguage]) ||
        "txt";
      resolvedFileName = `${resolvedFileName}.${fallbackExt}`;
    }

    const buffer = Buffer.from(data.content, "utf8");
    const validation = validateUploadedBuffer(resolvedFileName, buffer);
    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const agg = await prisma.fileRecord.aggregate({
      where: { userId: user.id },
      _sum: { sizeBytes: true },
    });
    const usedBytes = Number(agg._sum.sizeBytes ?? 0);
    if (usedBytes + buffer.length > Number(user.storageQuotaBytes)) {
      return NextResponse.json(
        { error: "Storage quota exceeded." },
        { status: 413 }
      );
    }

    const folderId = data.folderId || null;
    if (folderId) {
      const folder = await prisma.folder.findFirst({
        where: { id: folderId, userId: user.id, isDeleted: false },
      });
      if (!folder) {
        return NextResponse.json(
          { error: "Target folder not found." },
          { status: 404 }
        );
      }
    }

    const storageKey = await savePrivateFile(
      user.id,
      buffer,
      validation.extension
    );

    const category =
      data.category || suggestCategoryFromExtension(validation.extension);

    let subjectId: string | null = null;
    if (data.subject) {
      const subj = await prisma.subject.upsert({
        where: { userId_name: { userId: user.id, name: data.subject } },
        update: {},
        create: { userId: user.id, name: data.subject },
      });
      subjectId = subj.id;
    }

    const tagNames = Array.from(
      new Set(
        (data.tags || "")
          .split(",")
          .map((t) => t.trim().toLowerCase())
          .filter((t) => t.length > 0 && t.length <= 32)
      )
    );

    const created = await prisma.$transaction(async (tx) => {
      const row = await tx.fileRecord.create({
        data: {
          userId: user.id,
          folderId,
          subjectId,
          name: resolvedFileName,
          originalName: resolvedFileName,
          extension: validation.extension,
          mimeType: validation.mimeType,
          sizeBytes: BigInt(buffer.length),
          checksumSha256: validation.checksumSha256,
          storageKey,
          category,
          subject: data.subject || null,
          practicalNumber: data.practicalNumber || null,
          assignmentNumber: data.assignmentNumber || null,
          programmingLanguage:
            data.programmingLanguage || validation.detectedLanguage || null,
          description: data.description || null,
          version: 1,
        },
      });

      await tx.fileVersion.create({
        data: {
          fileId: row.id,
          userId: user.id,
          version: 1,
          sizeBytes: BigInt(buffer.length),
          checksumSha256: validation.checksumSha256,
          storageKey,
          note: "Created from inline code editor",
        },
      });

      for (const tName of tagNames) {
        const tag = await tx.tag.upsert({
          where: { userId_name: { userId: user.id, name: tName } },
          update: {},
          create: { userId: user.id, name: tName },
        });
        await tx.fileTag.create({ data: { fileId: row.id, tagId: tag.id } });
      }

      return tx.fileRecord.findUnique({
        where: { id: row.id },
        include: {
          folder: { select: { id: true, name: true } },
          favorites: { where: { userId: user.id }, select: { id: true } },
          fileTags: { include: { tag: true } },
        },
      });
    });

    if (created) {
      await logActivity({
        userId: user.id,
        action: "UPLOADED",
        entityType: "FILE",
        entityId: created.id,
        entityName: created.name,
        details: "Created via quick code paste",
      });
    }

    return NextResponse.json(
      serializeBigInt({
        file: created
          ? {
              ...created,
              isFavorite: false,
              tags: created.fileTags.map((ft) => ft.tag),
            }
          : null,
      }),
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to save code snippet." },
      { status: 500 }
    );
  }
}
