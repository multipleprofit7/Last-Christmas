import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma, serializeBigInt } from "@/lib/prisma";
import { logActivity } from "@/lib/activity";

const toggleSchema = z.object({
  fileId: z.string().optional(),
  folderId: z.string().optional(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const favorites = await prisma.favorite.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      file: {
        include: {
          folder: { select: { id: true, name: true } },
          fileTags: { include: { tag: true } },
        },
      },
      folder: {
        include: {
          _count: {
            select: {
              files: { where: { isDeleted: false } },
              children: { where: { isDeleted: false } },
            },
          },
        },
      },
    },
  });

  const files = favorites
    .filter((fav) => fav.file && !fav.file.isDeleted)
    .map((fav) => ({
      ...fav.file!,
      isFavorite: true,
      tags: fav.file!.fileTags.map((ft) => ft.tag),
    }));

  const folders = favorites
    .filter((fav) => fav.folder && !fav.folder.isDeleted)
    .map((fav) => ({
      ...fav.folder!,
      isFavorite: true,
      fileCount: fav.folder!._count.files,
      childCount: fav.folder!._count.children,
    }));

  return NextResponse.json(serializeBigInt({ files, folders }));
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = toggleSchema.safeParse(body);
    if (!parsed.success || (!parsed.data.fileId && !parsed.data.folderId)) {
      return NextResponse.json(
        { error: "Provide fileId or folderId" },
        { status: 400 }
      );
    }

    const { fileId, folderId } = parsed.data;

    if (fileId) {
      const file = await prisma.fileRecord.findFirst({
        where: { id: fileId, userId: user.id, isDeleted: false },
      });
      if (!file) {
        return NextResponse.json({ error: "File not found" }, { status: 404 });
      }
      const existing = await prisma.favorite.findUnique({
        where: { userId_fileId: { userId: user.id, fileId } },
      });
      if (existing) {
        await prisma.favorite.delete({ where: { id: existing.id } });
        return NextResponse.json({ isFavorite: false });
      }
      await prisma.favorite.create({ data: { userId: user.id, fileId } });
      await logActivity({
        userId: user.id,
        action: "FAVORITED",
        entityType: "FILE",
        entityId: file.id,
        entityName: file.name,
      });
      return NextResponse.json({ isFavorite: true });
    }

    if (folderId) {
      const folder = await prisma.folder.findFirst({
        where: { id: folderId, userId: user.id, isDeleted: false },
      });
      if (!folder) {
        return NextResponse.json({ error: "Folder not found" }, { status: 404 });
      }
      const existing = await prisma.favorite.findUnique({
        where: { userId_folderId: { userId: user.id, folderId } },
      });
      if (existing) {
        await prisma.favorite.delete({ where: { id: existing.id } });
        return NextResponse.json({ isFavorite: false });
      }
      await prisma.favorite.create({ data: { userId: user.id, folderId } });
      await logActivity({
        userId: user.id,
        action: "FAVORITED",
        entityType: "FOLDER",
        entityId: folder.id,
        entityName: folder.name,
      });
      return NextResponse.json({ isFavorite: true });
    }

    return NextResponse.json({ isFavorite: false });
  } catch {
    return NextResponse.json(
      { error: "Failed to toggle favorite." },
      { status: 500 }
    );
  }
}
