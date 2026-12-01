import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma, serializeBigInt } from "@/lib/prisma";
import { logActivity } from "@/lib/activity";

const updateFileSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  folderId: z.string().trim().nullable().optional(),
  category: z.string().trim().optional(),
  college: z.string().trim().max(120).nullable().optional(),
  department: z.string().trim().max(120).nullable().optional(),
  academicYear: z.string().trim().max(40).nullable().optional(),
  semester: z.string().trim().max(40).nullable().optional(),
  subject: z.string().trim().max(120).nullable().optional(),
  labSubject: z.string().trim().max(120).nullable().optional(),
  practicalNumber: z.string().trim().max(40).nullable().optional(),
  assignmentNumber: z.string().trim().max(40).nullable().optional(),
  experimentTitle: z.string().trim().max(160).nullable().optional(),
  programmingLanguage: z.string().trim().max(60).nullable().optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(32)).optional(),
});

async function getFolderBreadcrumbs(folderId: string | null, userId: string) {
  const crumbs: Array<{ id: string; name: string }> = [];
  let currentId = folderId;
  const seen = new Set<string>();
  while (currentId && !seen.has(currentId)) {
    seen.add(currentId);
    const f: { id: string; name: string; parentId: string | null } | null =
      await prisma.folder.findFirst({
        where: { id: currentId, userId },
        select: { id: true, name: true, parentId: true },
      });
    if (!f) break;
    crumbs.unshift({ id: f.id, name: f.name });
    currentId = f.parentId;
  }
  return crumbs;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const { searchParams } = new URL(request.url);
  const recordOpen = searchParams.get("open") === "1";

  const file = await prisma.fileRecord.findFirst({
    where: { id, userId: user.id, isDeleted: false },
    include: {
      folder: { select: { id: true, name: true } },
      favorites: { where: { userId: user.id }, select: { id: true } },
      fileTags: { include: { tag: true } },
      versions: { orderBy: { version: "desc" } },
    },
  });

  if (!file) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  if (recordOpen) {
    await prisma.fileRecord.update({
      where: { id: file.id },
      data: { lastOpenedAt: new Date() },
    });
    await logActivity({
      userId: user.id,
      action: "OPENED",
      entityType: "FILE",
      entityId: file.id,
      entityName: file.name,
    });
  }

  const breadcrumbs = await getFolderBreadcrumbs(file.folderId, user.id);

  return NextResponse.json(
    serializeBigInt({
      file: {
        ...file,
        isFavorite: file.favorites.length > 0,
        tags: file.fileTags.map((ft) => ft.tag),
      },
      breadcrumbs,
    })
  );
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const existing = await prisma.fileRecord.findFirst({
      where: { id, userId: user.id, isDeleted: false },
    });
    if (!existing) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    const body = await request.json();
    const parsed = updateFileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid metadata" },
        { status: 400 }
      );
    }

    const data = parsed.data;

    if (data.folderId !== undefined && data.folderId !== null) {
      const folder = await prisma.folder.findFirst({
        where: { id: data.folderId, userId: user.id, isDeleted: false },
      });
      if (!folder) {
        return NextResponse.json(
          { error: "Target folder not found." },
          { status: 404 }
        );
      }
    }

    let finalName = existing.name;
    if (data.name !== undefined) {
      finalName = data.name;
      if (!finalName.toLowerCase().endsWith(`.${existing.extension}`)) {
        finalName = `${finalName}.${existing.extension}`;
      }
    }

    let subjectId = existing.subjectId;
    if (data.subject !== undefined) {
      if (data.subject) {
        const subj = await prisma.subject.upsert({
          where: { userId_name: { userId: user.id, name: data.subject } },
          update: {},
          create: {
            userId: user.id,
            name: data.subject,
            semester: data.semester ?? existing.semester,
            academicYear: data.academicYear ?? existing.academicYear,
            department: data.department ?? existing.department,
          },
        });
        subjectId = subj.id;
      } else {
        subjectId = null;
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (data.tags !== undefined) {
        await tx.fileTag.deleteMany({ where: { fileId: id } });
        const uniqueTags = Array.from(
          new Set(data.tags.map((t) => t.toLowerCase()))
        );
        for (const tagName of uniqueTags) {
          const tag = await tx.tag.upsert({
            where: { userId_name: { userId: user.id, name: tagName } },
            update: {},
            create: { userId: user.id, name: tagName },
          });
          await tx.fileTag.create({ data: { fileId: id, tagId: tag.id } });
        }
      }

      return tx.fileRecord.update({
        where: { id },
        data: {
          name: finalName,
          subjectId,
          ...(data.folderId !== undefined ? { folderId: data.folderId } : {}),
          ...(data.category !== undefined ? { category: data.category } : {}),
          ...(data.college !== undefined ? { college: data.college } : {}),
          ...(data.department !== undefined
            ? { department: data.department }
            : {}),
          ...(data.academicYear !== undefined
            ? { academicYear: data.academicYear }
            : {}),
          ...(data.semester !== undefined ? { semester: data.semester } : {}),
          ...(data.subject !== undefined ? { subject: data.subject } : {}),
          ...(data.labSubject !== undefined
            ? { labSubject: data.labSubject }
            : {}),
          ...(data.practicalNumber !== undefined
            ? { practicalNumber: data.practicalNumber }
            : {}),
          ...(data.assignmentNumber !== undefined
            ? { assignmentNumber: data.assignmentNumber }
            : {}),
          ...(data.experimentTitle !== undefined
            ? { experimentTitle: data.experimentTitle }
            : {}),
          ...(data.programmingLanguage !== undefined
            ? { programmingLanguage: data.programmingLanguage }
            : {}),
          ...(data.description !== undefined
            ? { description: data.description }
            : {}),
        },
        include: {
          folder: { select: { id: true, name: true } },
          favorites: { where: { userId: user.id }, select: { id: true } },
          fileTags: { include: { tag: true } },
          versions: { orderBy: { version: "desc" } },
        },
      });
    });

    if (finalName !== existing.name) {
      await logActivity({
        userId: user.id,
        action: "RENAMED",
        entityType: "FILE",
        entityId: updated.id,
        entityName: updated.name,
        details: `Renamed from "${existing.name}"`,
      });
    } else if (data.folderId !== undefined && data.folderId !== existing.folderId) {
      await logActivity({
        userId: user.id,
        action: "MOVED",
        entityType: "FILE",
        entityId: updated.id,
        entityName: updated.name,
      });
    } else {
      await logActivity({
        userId: user.id,
        action: "UPDATED_METADATA",
        entityType: "FILE",
        entityId: updated.id,
        entityName: updated.name,
      });
    }

    return NextResponse.json(
      serializeBigInt({
        file: {
          ...updated,
          isFavorite: updated.favorites.length > 0,
          tags: updated.fileTags.map((ft) => ft.tag),
        },
      })
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to update file." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const existing = await prisma.fileRecord.findFirst({
      where: { id, userId: user.id, isDeleted: false },
    });
    if (!existing) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    await prisma.fileRecord.update({
      where: { id },
      data: { isDeleted: true, deletedAt: new Date() },
    });

    await logActivity({
      userId: user.id,
      action: "DELETED",
      entityType: "FILE",
      entityId: existing.id,
      entityName: existing.name,
      details: "Moved to Trash",
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Failed to move file to Trash." },
      { status: 500 }
    );
  }
}
