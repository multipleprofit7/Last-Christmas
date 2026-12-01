import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma, serializeBigInt } from "@/lib/prisma";
import { logActivity } from "@/lib/activity";
import { readPrivateFile } from "@/lib/storage";
import { isCodeExtension, isTextExtension } from "@/lib/format";

const updateFolderSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  parentId: z.string().trim().nullable().optional(),
  category: z.string().trim().optional(),
  college: z.string().trim().max(120).nullable().optional(),
  department: z.string().trim().max(120).nullable().optional(),
  academicYear: z.string().trim().max(40).nullable().optional(),
  semester: z.string().trim().max(40).nullable().optional(),
  subject: z.string().trim().max(120).nullable().optional(),
  practicalNumber: z.string().trim().max(40).nullable().optional(),
  assignmentNumber: z.string().trim().max(40).nullable().optional(),
  color: z.string().trim().max(20).optional(),
});

async function buildBreadcrumbs(folderId: string, userId: string) {
  const crumbs: Array<{ id: string; name: string }> = [];
  let currentId: string | null = folderId;
  const visited = new Set<string>();

  while (currentId && !visited.has(currentId)) {
    visited.add(currentId);
    const row: { id: string; name: string; parentId: string | null } | null =
      await prisma.folder.findFirst({
        where: { id: currentId, userId },
        select: { id: true, name: true, parentId: true },
      });
    if (!row) break;
    crumbs.unshift({ id: row.id, name: row.name });
    currentId = row.parentId;
  }

  return crumbs;
}

async function collectDescendantFolderIds(
  rootId: string,
  userId: string
): Promise<string[]> {
  const allFolders = await prisma.folder.findMany({
    where: { userId },
    select: { id: true, parentId: true },
  });

  const childrenByParent = new Map<string, string[]>();
  for (const f of allFolders) {
    if (f.parentId) {
      const arr = childrenByParent.get(f.parentId) || [];
      arr.push(f.id);
      childrenByParent.set(f.parentId, arr);
    }
  }

  const collected: string[] = [rootId];
  const queue: string[] = [rootId];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    const kids = childrenByParent.get(cur) || [];
    for (const k of kids) {
      if (!collected.includes(k)) {
        collected.push(k);
        queue.push(k);
      }
    }
  }
  return collected;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const includeSnippets = searchParams.get("includeSnippets") === "1";
  const { id } = await context.params;
  const folder = await prisma.folder.findFirst({
    where: { id, userId: user.id, isDeleted: false },
    include: {
      favorites: { where: { userId: user.id }, select: { id: true } },
    },
  });

  if (!folder) {
    return NextResponse.json({ error: "Folder not found" }, { status: 404 });
  }

  const [breadcrumbs, children, files] = await Promise.all([
    buildBreadcrumbs(folder.id, user.id),
    prisma.folder.findMany({
      where: { userId: user.id, parentId: folder.id, isDeleted: false },
      orderBy: { name: "asc" },
      include: {
        _count: {
          select: {
            files: { where: { isDeleted: false } },
            children: { where: { isDeleted: false } },
          },
        },
        favorites: { where: { userId: user.id }, select: { id: true } },
      },
    }),
    prisma.fileRecord.findMany({
      where: { userId: user.id, folderId: folder.id, isDeleted: false },
      orderBy: { createdAt: "desc" },
      include: {
        favorites: { where: { userId: user.id }, select: { id: true } },
        fileTags: { include: { tag: true } },
      },
    }),
  ]);

  const enrichedFiles = await Promise.all(
    files.map(async (f) => {
      let codePreview: string | null = null;
      if (
        includeSnippets &&
        (isCodeExtension(f.extension) || isTextExtension(f.extension)) &&
        Number(f.sizeBytes) <= 512 * 1024
      ) {
        try {
          const buf = await readPrivateFile(f.storageKey);
          codePreview = buf
            .subarray(0, 320)
            .toString("utf8")
            .split("\n")
            .slice(0, 5)
            .join("\n")
            .trimEnd();
        } catch {
          codePreview = null;
        }
      }
      return {
        ...f,
        isFavorite: f.favorites.length > 0,
        tags: f.fileTags.map((ft) => ft.tag),
        codePreview,
      };
    })
  );

  return NextResponse.json(
    serializeBigInt({
      folder: { ...folder, isFavorite: folder.favorites.length > 0 },
      breadcrumbs,
      children: children.map((c) => ({
        ...c,
        isFavorite: c.favorites.length > 0,
        fileCount: c._count.files,
        childCount: c._count.children,
      })),
      files: enrichedFiles,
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
    const existing = await prisma.folder.findFirst({
      where: { id, userId: user.id, isDeleted: false },
    });
    if (!existing) {
      return NextResponse.json({ error: "Folder not found" }, { status: 404 });
    }

    const body = await request.json();
    const parsed = updateFolderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid update" },
        { status: 400 }
      );
    }

    const data = parsed.data;

    if (data.parentId !== undefined && data.parentId !== null) {
      if (data.parentId === id) {
        return NextResponse.json(
          { error: "Cannot move a folder inside itself." },
          { status: 400 }
        );
      }
      const descendants = await collectDescendantFolderIds(id, user.id);
      if (descendants.includes(data.parentId)) {
        return NextResponse.json(
          { error: "Cannot move a folder into one of its subfolders." },
          { status: 400 }
        );
      }
      const targetParent = await prisma.folder.findFirst({
        where: { id: data.parentId, userId: user.id, isDeleted: false },
      });
      if (!targetParent) {
        return NextResponse.json(
          { error: "Destination folder not found." },
          { status: 404 }
        );
      }
    }

    const updated = await prisma.folder.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.parentId !== undefined ? { parentId: data.parentId } : {}),
        ...(data.category !== undefined ? { category: data.category } : {}),
        ...(data.college !== undefined ? { college: data.college } : {}),
        ...(data.department !== undefined ? { department: data.department } : {}),
        ...(data.academicYear !== undefined ? { academicYear: data.academicYear } : {}),
        ...(data.semester !== undefined ? { semester: data.semester } : {}),
        ...(data.subject !== undefined ? { subject: data.subject } : {}),
        ...(data.practicalNumber !== undefined
          ? { practicalNumber: data.practicalNumber }
          : {}),
        ...(data.assignmentNumber !== undefined
          ? { assignmentNumber: data.assignmentNumber }
          : {}),
        ...(data.color !== undefined ? { color: data.color } : {}),
      },
    });

    if (data.name && data.name !== existing.name) {
      await logActivity({
        userId: user.id,
        action: "RENAMED",
        entityType: "FOLDER",
        entityId: updated.id,
        entityName: updated.name,
        details: `Renamed from "${existing.name}"`,
      });
    } else if (data.parentId !== undefined && data.parentId !== existing.parentId) {
      await logActivity({
        userId: user.id,
        action: "MOVED",
        entityType: "FOLDER",
        entityId: updated.id,
        entityName: updated.name,
      });
    }

    return NextResponse.json(serializeBigInt({ folder: updated }));
  } catch {
    return NextResponse.json(
      { error: "Failed to update folder." },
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
    const existing = await prisma.folder.findFirst({
      where: { id, userId: user.id, isDeleted: false },
    });
    if (!existing) {
      return NextResponse.json({ error: "Folder not found" }, { status: 404 });
    }

    const folderIds = await collectDescendantFolderIds(id, user.id);
    const now = new Date();

    await prisma.$transaction([
      prisma.folder.updateMany({
        where: { id: { in: folderIds }, userId: user.id },
        data: { isDeleted: true, deletedAt: now },
      }),
      prisma.fileRecord.updateMany({
        where: { folderId: { in: folderIds }, userId: user.id, isDeleted: false },
        data: { isDeleted: true, deletedAt: now },
      }),
    ]);

    await logActivity({
      userId: user.id,
      action: "DELETED",
      entityType: "FOLDER",
      entityId: existing.id,
      entityName: existing.name,
      details: "Moved folder and contents to Trash",
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Failed to delete folder." },
      { status: 500 }
    );
  }
}
