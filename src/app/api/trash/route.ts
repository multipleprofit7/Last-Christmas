import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma, serializeBigInt } from "@/lib/prisma";
import { deletePrivateFile } from "@/lib/storage";
import { logActivity } from "@/lib/activity";

const trashActionSchema = z.object({
  action: z.enum(["restore", "permanentDelete", "emptyTrash"]),
  entityType: z.enum(["FILE", "FOLDER"]).optional(),
  id: z.string().optional(),
});

async function collectDescendantIds(
  rootId: string,
  userId: string
): Promise<string[]> {
  const all = await prisma.folder.findMany({
    where: { userId },
    select: { id: true, parentId: true },
  });
  const map = new Map<string, string[]>();
  for (const f of all) {
    if (f.parentId) {
      const list = map.get(f.parentId) || [];
      list.push(f.id);
      map.set(f.parentId, list);
    }
  }
  const result = [rootId];
  const queue = [rootId];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const child of map.get(cur) || []) {
      if (!result.includes(child)) {
        result.push(child);
        queue.push(child);
      }
    }
  }
  return result;
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [files, folders] = await Promise.all([
    prisma.fileRecord.findMany({
      where: { userId: user.id, isDeleted: true },
      orderBy: { deletedAt: "desc" },
      include: {
        folder: { select: { id: true, name: true, isDeleted: true } },
      },
    }),
    prisma.folder.findMany({
      where: { userId: user.id, isDeleted: true },
      orderBy: { deletedAt: "desc" },
    }),
  ]);

  return NextResponse.json(serializeBigInt({ files, folders }));
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = trashActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid trash action" }, { status: 400 });
    }

    const { action, entityType, id } = parsed.data;

    if (action === "emptyTrash") {
      const deletedFiles = await prisma.fileRecord.findMany({
        where: { userId: user.id, isDeleted: true },
        include: { versions: true },
      });

      const keys = new Set<string>();
      for (const f of deletedFiles) {
        keys.add(f.storageKey);
        f.versions.forEach((v) => keys.add(v.storageKey));
      }

      await prisma.$transaction([
        prisma.fileRecord.deleteMany({
          where: { userId: user.id, isDeleted: true },
        }),
        prisma.folder.deleteMany({
          where: { userId: user.id, isDeleted: true },
        }),
      ]);

      await Promise.all(Array.from(keys).map((k) => deletePrivateFile(k)));

      await logActivity({
        userId: user.id,
        action: "PERMANENTLY_DELETED",
        entityType: "FILE",
        entityId: "trash",
        entityName: "Emptied Trash",
        details: `Removed ${deletedFiles.length} file(s)`,
      });

      return NextResponse.json({ success: true });
    }

    if (!id || !entityType) {
      return NextResponse.json(
        { error: "Missing id or entityType" },
        { status: 400 }
      );
    }

    if (entityType === "FILE") {
      const file = await prisma.fileRecord.findFirst({
        where: { id, userId: user.id, isDeleted: true },
        include: { versions: true },
      });
      if (!file) {
        return NextResponse.json(
          { error: "Trashed file not found" },
          { status: 404 }
        );
      }

      if (action === "restore") {
        // If parent folder is deleted or missing, restore to root
        let targetFolderId = file.folderId;
        if (targetFolderId) {
          const parent = await prisma.folder.findFirst({
            where: { id: targetFolderId, userId: user.id, isDeleted: false },
          });
          if (!parent) targetFolderId = null;
        }
        await prisma.fileRecord.update({
          where: { id: file.id },
          data: { isDeleted: false, deletedAt: null, folderId: targetFolderId },
        });
        await logActivity({
          userId: user.id,
          action: "RESTORED",
          entityType: "FILE",
          entityId: file.id,
          entityName: file.name,
        });
        return NextResponse.json({ success: true });
      }

      // permanentDelete
      const keys = new Set<string>([file.storageKey]);
      file.versions.forEach((v) => keys.add(v.storageKey));
      await prisma.fileRecord.delete({ where: { id: file.id } });
      await Promise.all(Array.from(keys).map((k) => deletePrivateFile(k)));
      await logActivity({
        userId: user.id,
        action: "PERMANENTLY_DELETED",
        entityType: "FILE",
        entityId: file.id,
        entityName: file.name,
      });
      return NextResponse.json({ success: true });
    }

    // FOLDER
    const folder = await prisma.folder.findFirst({
      where: { id, userId: user.id, isDeleted: true },
    });
    if (!folder) {
      return NextResponse.json(
        { error: "Trashed folder not found" },
        { status: 404 }
      );
    }

    const folderIds = await collectDescendantIds(folder.id, user.id);

    if (action === "restore") {
      let targetParentId = folder.parentId;
      if (targetParentId) {
        const parent = await prisma.folder.findFirst({
          where: { id: targetParentId, userId: user.id, isDeleted: false },
        });
        if (!parent) targetParentId = null;
      }

      await prisma.$transaction([
        prisma.folder.update({
          where: { id: folder.id },
          data: { parentId: targetParentId },
        }),
        prisma.folder.updateMany({
          where: { id: { in: folderIds }, userId: user.id },
          data: { isDeleted: false, deletedAt: null },
        }),
        prisma.fileRecord.updateMany({
          where: { folderId: { in: folderIds }, userId: user.id },
          data: { isDeleted: false, deletedAt: null },
        }),
      ]);

      await logActivity({
        userId: user.id,
        action: "RESTORED",
        entityType: "FOLDER",
        entityId: folder.id,
        entityName: folder.name,
      });
      return NextResponse.json({ success: true });
    }

    // permanentDelete folder + descendants + files
    const filesInFolders = await prisma.fileRecord.findMany({
      where: { folderId: { in: folderIds }, userId: user.id },
      include: { versions: true },
    });
    const keys = new Set<string>();
    for (const f of filesInFolders) {
      keys.add(f.storageKey);
      f.versions.forEach((v) => keys.add(v.storageKey));
    }

    await prisma.$transaction([
      prisma.fileRecord.deleteMany({
        where: { folderId: { in: folderIds }, userId: user.id },
      }),
      prisma.folder.deleteMany({
        where: { id: { in: folderIds }, userId: user.id },
      }),
    ]);

    await Promise.all(Array.from(keys).map((k) => deletePrivateFile(k)));
    await logActivity({
      userId: user.id,
      action: "PERMANENTLY_DELETED",
      entityType: "FOLDER",
      entityId: folder.id,
      entityName: folder.name,
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Trash operation failed." },
      { status: 500 }
    );
  }
}
