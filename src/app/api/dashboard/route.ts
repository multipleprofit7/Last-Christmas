import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma, serializeBigInt } from "@/lib/prisma";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [
    totalFiles,
    totalPracticalLabs,
    totalAssignments,
    totalProjects,
    totalCodes,
    totalNotes,
    storageAgg,
    recentlyUploaded,
    recentlyOpened,
    favoriteRows,
    recentActivity,
    foldersCount,
    trashFilesCount,
    trashFoldersCount,
  ] = await Promise.all([
    prisma.fileRecord.count({ where: { userId: user.id, isDeleted: false } }),
    prisma.fileRecord.count({
      where: { userId: user.id, isDeleted: false, category: "PRACTICAL_LABS" },
    }),
    prisma.fileRecord.count({
      where: { userId: user.id, isDeleted: false, category: "ASSIGNMENTS" },
    }),
    prisma.fileRecord.count({
      where: { userId: user.id, isDeleted: false, category: "PROJECTS" },
    }),
    prisma.fileRecord.count({
      where: { userId: user.id, isDeleted: false, category: "PROGRAMMING_CODES" },
    }),
    prisma.fileRecord.count({
      where: {
        userId: user.id,
        isDeleted: false,
        category: { in: ["NOTES", "PRESENTATIONS"] },
      },
    }),
    prisma.fileRecord.aggregate({
      where: { userId: user.id },
      _sum: { sizeBytes: true },
    }),
    prisma.fileRecord.findMany({
      where: { userId: user.id, isDeleted: false },
      orderBy: { createdAt: "desc" },
      take: 6,
      include: {
        favorites: { where: { userId: user.id }, select: { id: true } },
        fileTags: { include: { tag: true } },
      },
    }),
    prisma.fileRecord.findMany({
      where: {
        userId: user.id,
        isDeleted: false,
        lastOpenedAt: { not: null },
      },
      orderBy: { lastOpenedAt: "desc" },
      take: 6,
      include: {
        favorites: { where: { userId: user.id }, select: { id: true } },
        fileTags: { include: { tag: true } },
      },
    }),
    prisma.favorite.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: {
        file: {
          include: {
            fileTags: { include: { tag: true } },
          },
        },
        folder: true,
      },
    }),
    prisma.recentActivity.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 15,
    }),
    prisma.folder.count({ where: { userId: user.id, isDeleted: false } }),
    prisma.fileRecord.count({ where: { userId: user.id, isDeleted: true } }),
    prisma.folder.count({ where: { userId: user.id, isDeleted: true } }),
  ]);

  const formattedFavorites = favoriteRows
    .filter(
      (fav) =>
        (fav.file && !fav.file.isDeleted) || (fav.folder && !fav.folder.isDeleted)
    )
    .map((fav) => ({
      id: fav.id,
      type: fav.file ? "FILE" : "FOLDER",
      file: fav.file
        ? {
            ...fav.file,
            isFavorite: true,
            tags: fav.file.fileTags.map((ft) => ft.tag),
          }
        : null,
      folder: fav.folder
        ? { ...fav.folder, isFavorite: true }
        : null,
      createdAt: fav.createdAt,
    }));

  return NextResponse.json(
    serializeBigInt({
      stats: {
        totalFiles,
        totalPracticalLabs,
        totalAssignments,
        totalProjects,
        totalCodes,
        totalNotes,
        foldersCount,
        trashCount: trashFilesCount + trashFoldersCount,
        storageUsedBytes: Number(storageAgg._sum.sizeBytes ?? 0),
        storageQuotaBytes: Number(user.storageQuotaBytes),
      },
      recentlyUploaded: recentlyUploaded.map((f) => ({
        ...f,
        isFavorite: f.favorites.length > 0,
        tags: f.fileTags.map((ft) => ft.tag),
      })),
      recentlyOpened: recentlyOpened.map((f) => ({
        ...f,
        isFavorite: f.favorites.length > 0,
        tags: f.fileTags.map((ft) => ft.tag),
      })),
      favorites: formattedFavorites,
      recentActivity,
    })
  );
}
