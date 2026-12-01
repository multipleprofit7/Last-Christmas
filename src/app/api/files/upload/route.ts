import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma, serializeBigInt } from "@/lib/prisma";
import { validateUploadedBuffer } from "@/lib/file-validation";
import { savePrivateFile } from "@/lib/storage";
import { suggestCategoryFromExtension } from "@/lib/constants";
import { logActivity } from "@/lib/activity";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const ip = getClientIp(request);
    const rate = checkRateLimit(`upload:${user.id}:${ip}`, 60, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Upload rate limit reached. Wait ${rate.retryAfterSeconds}s.` },
        { status: 429 }
      );
    }

    const formData = await request.formData();
    const rawFile = formData.get("file");
    if (!(rawFile instanceof File)) {
      return NextResponse.json({ error: "No file received." }, { status: 400 });
    }

    const customName = (formData.get("name") as string | null)?.trim();
    const folderId = (formData.get("folderId") as string | null)?.trim() || null;
    const categoryInput = (formData.get("category") as string | null)?.trim();
    const college = (formData.get("college") as string | null)?.trim() || user.college || null;
    const department =
      (formData.get("department") as string | null)?.trim() || user.department || null;
    const academicYear =
      (formData.get("academicYear") as string | null)?.trim() || user.academicYear || null;
    const semester =
      (formData.get("semester") as string | null)?.trim() || user.semester || null;
    const subject = (formData.get("subject") as string | null)?.trim() || null;
    const labSubject = (formData.get("labSubject") as string | null)?.trim() || null;
    const practicalNumber =
      (formData.get("practicalNumber") as string | null)?.trim() || null;
    const assignmentNumber =
      (formData.get("assignmentNumber") as string | null)?.trim() || null;
    const experimentTitle =
      (formData.get("experimentTitle") as string | null)?.trim() || null;
    const programmingLanguageInput = (
      formData.get("programmingLanguage") as string | null
    )?.trim();
    const description =
      (formData.get("description") as string | null)?.trim() || null;
    const tagsRaw = (formData.get("tags") as string | null) || "";
    const allowDuplicate = formData.get("allowDuplicate") === "true";
    const replaceFileId = (formData.get("replaceFileId") as string | null)?.trim();

    const buffer = Buffer.from(await rawFile.arrayBuffer());
    const validation = validateUploadedBuffer(rawFile.name, buffer);

    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    // Check storage quota
    const agg = await prisma.fileRecord.aggregate({
      where: { userId: user.id },
      _sum: { sizeBytes: true },
    });
    const usedBytes = Number(agg._sum.sizeBytes ?? 0);
    const quotaBytes = Number(user.storageQuotaBytes);
    if (usedBytes + buffer.length > quotaBytes) {
      return NextResponse.json(
        {
          error:
            "Storage quota exceeded. Free up space in Trash or increase your storage limit in Settings.",
        },
        { status: 413 }
      );
    }

    if (folderId) {
      const folder = await prisma.folder.findFirst({
        where: { id: folderId, userId: user.id, isDeleted: false },
      });
      if (!folder) {
        return NextResponse.json(
          { error: "Target folder does not exist." },
          { status: 404 }
        );
      }
    }

    // Duplicate detection by SHA-256 + original name/folder unless explicitly allowed or versioning
    if (!allowDuplicate && !replaceFileId) {
      const existingDup = await prisma.fileRecord.findFirst({
        where: {
          userId: user.id,
          checksumSha256: validation.checksumSha256,
          isDeleted: false,
        },
        select: { id: true, name: true, createdAt: true },
      });
      if (existingDup) {
        return NextResponse.json(
          {
            error: `Duplicate file detected: "${existingDup.name}" already has identical content.`,
            duplicate: existingDup,
          },
          { status: 409 }
        );
      }
    }

    const storageKey = await savePrivateFile(
      user.id,
      buffer,
      validation.extension
    );

    // Handle new version upload on an existing file
    if (replaceFileId) {
      const existingFile = await prisma.fileRecord.findFirst({
        where: { id: replaceFileId, userId: user.id, isDeleted: false },
      });
      if (!existingFile) {
        return NextResponse.json(
          { error: "Target file for version update not found." },
          { status: 404 }
        );
      }
      const nextVersion = existingFile.version + 1;
      const updated = await prisma.$transaction(async (tx) => {
        await tx.fileVersion.create({
          data: {
            fileId: existingFile.id,
            userId: user.id,
            version: nextVersion,
            sizeBytes: BigInt(buffer.length),
            checksumSha256: validation.checksumSha256,
            storageKey,
            note: `Uploaded v${nextVersion} (${rawFile.name})`,
          },
        });
        return tx.fileRecord.update({
          where: { id: existingFile.id },
          data: {
            sizeBytes: BigInt(buffer.length),
            checksumSha256: validation.checksumSha256,
            storageKey,
            version: nextVersion,
          },
          include: {
            folder: { select: { id: true, name: true } },
            favorites: { where: { userId: user.id }, select: { id: true } },
            fileTags: { include: { tag: true } },
          },
        });
      });

      await logActivity({
        userId: user.id,
        action: "UPLOADED",
        entityType: "FILE",
        entityId: updated.id,
        entityName: updated.name,
        details: `Uploaded version v${nextVersion}`,
      });

      return NextResponse.json(
        serializeBigInt({
          file: {
            ...updated,
            isFavorite: updated.favorites.length > 0,
            tags: updated.fileTags.map((ft) => ft.tag),
          },
        }),
        { status: 201 }
      );
    }

    // Ensure Subject record exists if subject name was provided
    let subjectId: string | null = null;
    if (subject) {
      const subj = await prisma.subject.upsert({
        where: { userId_name: { userId: user.id, name: subject } },
        update: {},
        create: {
          userId: user.id,
          name: subject,
          semester,
          academicYear,
          department,
        },
      });
      subjectId = subj.id;
    }

    // Parse tags
    const tagNames = Array.from(
      new Set(
        tagsRaw
          .split(",")
          .map((t) => t.trim().toLowerCase())
          .filter((t) => t.length > 0 && t.length <= 32)
      )
    );

    // Ensure display name keeps extension if customName omitted it
    let finalName = customName || rawFile.name;
    if (
      customName &&
      !customName.toLowerCase().endsWith(`.${validation.extension}`)
    ) {
      finalName = `${customName}.${validation.extension}`;
    }

    const category =
      categoryInput || suggestCategoryFromExtension(validation.extension);

    const createdFile = await prisma.$transaction(async (tx) => {
      const fileRow = await tx.fileRecord.create({
        data: {
          userId: user.id,
          folderId,
          subjectId,
          name: finalName,
          originalName: rawFile.name,
          extension: validation.extension,
          mimeType: validation.mimeType,
          sizeBytes: BigInt(buffer.length),
          checksumSha256: validation.checksumSha256,
          storageKey,
          category,
          college,
          department,
          academicYear,
          semester,
          subject,
          labSubject,
          practicalNumber,
          assignmentNumber,
          experimentTitle,
          programmingLanguage:
            programmingLanguageInput || validation.detectedLanguage || null,
          description,
          version: 1,
        },
      });

      await tx.fileVersion.create({
        data: {
          fileId: fileRow.id,
          userId: user.id,
          version: 1,
          sizeBytes: BigInt(buffer.length),
          checksumSha256: validation.checksumSha256,
          storageKey,
          note: "Initial upload",
        },
      });

      for (const tagName of tagNames) {
        const tag = await tx.tag.upsert({
          where: { userId_name: { userId: user.id, name: tagName } },
          update: {},
          create: { userId: user.id, name: tagName },
        });
        await tx.fileTag.create({
          data: { fileId: fileRow.id, tagId: tag.id },
        });
      }

      return tx.fileRecord.findUnique({
        where: { id: fileRow.id },
        include: {
          folder: { select: { id: true, name: true } },
          favorites: { where: { userId: user.id }, select: { id: true } },
          fileTags: { include: { tag: true } },
        },
      });
    });

    if (createdFile) {
      await logActivity({
        userId: user.id,
        action: "UPLOADED",
        entityType: "FILE",
        entityId: createdFile.id,
        entityName: createdFile.name,
        details: subject ? `Subject: ${subject}` : `Category: ${category}`,
      });
    }

    return NextResponse.json(
      serializeBigInt({
        file: createdFile
          ? {
              ...createdFile,
              isFavorite: createdFile.favorites.length > 0,
              tags: createdFile.fileTags.map((ft) => ft.tag),
            }
          : null,
      }),
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Upload failed due to a server error." },
      { status: 500 }
    );
  }
}
