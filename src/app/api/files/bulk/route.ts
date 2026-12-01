import { NextResponse } from "next/server";
import { z } from "zod";
import JSZip from "jszip";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readPrivateFile, deletePrivateFile } from "@/lib/storage";
import { logActivity } from "@/lib/activity";

const bulkSchema = z.object({
  action: z.enum(["delete", "move", "restore", "permanentDelete", "download"]),
  fileIds: z.array(z.string().min(1)).min(1, "Select at least one file"),
  targetFolderId: z.string().nullable().optional(),
});

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = bulkSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid bulk action" },
        { status: 400 }
      );
    }

    const { action, fileIds, targetFolderId } = parsed.data;

    if (action === "delete") {
      const files = await prisma.fileRecord.findMany({
        where: { id: { in: fileIds }, userId: user.id, isDeleted: false },
        select: { id: true, name: true },
      });
      await prisma.fileRecord.updateMany({
        where: { id: { in: files.map((f) => f.id) }, userId: user.id },
        data: { isDeleted: true, deletedAt: new Date() },
      });
      await logActivity({
        userId: user.id,
        action: "DELETED",
        entityType: "FILE",
        entityId: files[0]?.id || "bulk",
        entityName: `${files.length} file(s)`,
        details: "Bulk moved to Trash",
      });
      return NextResponse.json({ count: files.length });
    }

    if (action === "move") {
      if (targetFolderId) {
        const folder = await prisma.folder.findFirst({
          where: { id: targetFolderId, userId: user.id, isDeleted: false },
        });
        if (!folder) {
          return NextResponse.json(
            { error: "Destination folder not found." },
            { status: 404 }
          );
        }
      }
      const res = await prisma.fileRecord.updateMany({
        where: { id: { in: fileIds }, userId: user.id, isDeleted: false },
        data: { folderId: targetFolderId ?? null },
      });
      await logActivity({
        userId: user.id,
        action: "MOVED",
        entityType: "FILE",
        entityId: fileIds[0],
        entityName: `${res.count} file(s)`,
      });
      return NextResponse.json({ count: res.count });
    }

    if (action === "restore") {
      const res = await prisma.fileRecord.updateMany({
        where: { id: { in: fileIds }, userId: user.id, isDeleted: true },
        data: { isDeleted: false, deletedAt: null },
      });
      await logActivity({
        userId: user.id,
        action: "RESTORED",
        entityType: "FILE",
        entityId: fileIds[0],
        entityName: `${res.count} file(s)`,
      });
      return NextResponse.json({ count: res.count });
    }

    if (action === "permanentDelete") {
      const files = await prisma.fileRecord.findMany({
        where: { id: { in: fileIds }, userId: user.id },
        include: { versions: true },
      });
      const keys = new Set<string>();
      for (const f of files) {
        keys.add(f.storageKey);
        f.versions.forEach((v) => keys.add(v.storageKey));
      }
      await prisma.fileRecord.deleteMany({
        where: { id: { in: files.map((f) => f.id) }, userId: user.id },
      });
      await Promise.all(Array.from(keys).map((k) => deletePrivateFile(k)));
      await logActivity({
        userId: user.id,
        action: "PERMANENTLY_DELETED",
        entityType: "FILE",
        entityId: fileIds[0],
        entityName: `${files.length} file(s)`,
      });
      return NextResponse.json({ count: files.length });
    }

    // action === "download"
    const files = await prisma.fileRecord.findMany({
      where: { id: { in: fileIds }, userId: user.id, isDeleted: false },
    });
    if (files.length === 0) {
      return NextResponse.json({ error: "No downloadable files found" }, { status: 404 });
    }

    const zip = new JSZip();
    const usedNames = new Map<string, number>();

    for (const file of files) {
      try {
        const buf = await readPrivateFile(file.storageKey);
        let entryName = file.name;
        const count = usedNames.get(entryName) ?? 0;
        usedNames.set(entryName, count + 1);
        if (count > 0) {
          entryName = `(${count}) ${entryName}`;
        }
        zip.file(entryName, buf);
      } catch {
        // skip missing storage file
      }
    }

    const archiveBuffer = await zip.generateAsync({ type: "nodebuffer" });

    await logActivity({
      userId: user.id,
      action: "DOWNLOADED",
      entityType: "FILE",
      entityId: "bulk",
      entityName: `${files.length} file(s) archive`,
    });

    return new NextResponse(new Uint8Array(archiveBuffer), {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="last-christmas-bundle.zip"`,
        "Content-Length": String(archiveBuffer.length),
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Bulk operation failed." },
      { status: 500 }
    );
  }
}
