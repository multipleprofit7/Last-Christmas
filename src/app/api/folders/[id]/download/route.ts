import { NextResponse } from "next/server";
import JSZip from "jszip";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readPrivateFile } from "@/lib/storage";
import { logActivity } from "@/lib/activity";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const rootFolder = await prisma.folder.findFirst({
    where: { id, userId: user.id, isDeleted: false },
  });

  if (!rootFolder) {
    return NextResponse.json({ error: "Folder not found" }, { status: 404 });
  }

  // Build full tree of descendant folders
  const allFolders = await prisma.folder.findMany({
    where: { userId: user.id, isDeleted: false },
    select: { id: true, name: true, parentId: true },
  });

  const childrenMap = new Map<string, Array<{ id: string; name: string }>>();
  for (const f of allFolders) {
    if (f.parentId) {
      const arr = childrenMap.get(f.parentId) || [];
      arr.push({ id: f.id, name: f.name });
      childrenMap.set(f.parentId, arr);
    }
  }

  const folderPaths = new Map<string, string>();
  folderPaths.set(rootFolder.id, "");
  const folderIds: string[] = [rootFolder.id];
  const queue: string[] = [rootFolder.id];

  while (queue.length > 0) {
    const curId = queue.shift()!;
    const curPath = folderPaths.get(curId) || "";
    const kids = childrenMap.get(curId) || [];
    for (const kid of kids) {
      const nextPath = curPath ? `${curPath}/${kid.name}` : kid.name;
      folderPaths.set(kid.id, nextPath);
      folderIds.push(kid.id);
      queue.push(kid.id);
    }
  }

  const files = await prisma.fileRecord.findMany({
    where: {
      userId: user.id,
      folderId: { in: folderIds },
      isDeleted: false,
    },
    orderBy: { name: "asc" },
  });

  const zip = new JSZip();
  const usedPaths = new Map<string, number>();

  for (const file of files) {
    try {
      const buf = await readPrivateFile(file.storageKey);
      const dir = (file.folderId && folderPaths.get(file.folderId)) || "";
      let entryPath = dir ? `${dir}/${file.name}` : file.name;
      const count = usedPaths.get(entryPath) ?? 0;
      usedPaths.set(entryPath, count + 1);
      if (count > 0) {
        entryPath = dir ? `${dir}/(${count}) ${file.name}` : `(${count}) ${file.name}`;
      }
      zip.file(entryPath, buf);
    } catch {
      // skip missing blob
    }
  }

  const archiveBuffer = await zip.generateAsync({ type: "nodebuffer" });
  const safeFolderName = rootFolder.name.replace(/[^a-zA-Z0-9._-]+/g, "_") || "folder";

  await logActivity({
    userId: user.id,
    action: "DOWNLOADED",
    entityType: "FOLDER",
    entityId: rootFolder.id,
    entityName: `${rootFolder.name}.zip`,
    details: `Exported ${files.length} file(s)`,
  });

  return new NextResponse(new Uint8Array(archiveBuffer), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${encodeURIComponent(safeFolderName)}.zip"`,
      "Content-Length": String(archiveBuffer.length),
      "Cache-Control": "private, no-store",
    },
  });
}
