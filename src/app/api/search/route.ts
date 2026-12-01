import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma, serializeBigInt } from "@/lib/prisma";

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim();
  const category = searchParams.get("category");
  const saveHistory = searchParams.get("save") === "1";

  if (saveHistory && q.length >= 2) {
    await prisma.searchHistory.deleteMany({
      where: { userId: user.id, query: q },
    });
    await prisma.searchHistory.create({
      data: { userId: user.id, query: q },
    });
  }

  const history = await prisma.searchHistory.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 8,
  });

  if (!q) {
    const recentFiles = await prisma.fileRecord.findMany({
      where: { userId: user.id, isDeleted: false },
      orderBy: { updatedAt: "desc" },
      take: 6,
      include: {
        folder: { select: { id: true, name: true } },
        fileTags: { include: { tag: true } },
      },
    });
    return NextResponse.json(
      serializeBigInt({
        files: recentFiles.map((f) => ({
          ...f,
          tags: f.fileTags.map((ft) => ft.tag),
        })),
        folders: [],
        history,
      })
    );
  }

  const fileWhere: Record<string, unknown> = {
    userId: user.id,
    isDeleted: false,
    OR: [
      { name: { contains: q } },
      { originalName: { contains: q } },
      { subject: { contains: q } },
      { labSubject: { contains: q } },
      { description: { contains: q } },
      { practicalNumber: { contains: q } },
      { assignmentNumber: { contains: q } },
      { experimentTitle: { contains: q } },
      { programmingLanguage: { contains: q } },
      { semester: { contains: q } },
      {
        fileTags: {
          some: {
            tag: { name: { contains: q.toLowerCase() } },
          },
        },
      },
    ],
  };

  if (category && category !== "ALL") {
    fileWhere.category = category;
  }

  const [files, folders] = await Promise.all([
    prisma.fileRecord.findMany({
      where: fileWhere,
      orderBy: { updatedAt: "desc" },
      take: 25,
      include: {
        folder: { select: { id: true, name: true } },
        fileTags: { include: { tag: true } },
      },
    }),
    prisma.folder.findMany({
      where: {
        userId: user.id,
        isDeleted: false,
        OR: [
          { name: { contains: q } },
          { subject: { contains: q } },
          { semester: { contains: q } },
          { practicalNumber: { contains: q } },
          { assignmentNumber: { contains: q } },
        ],
      },
      orderBy: { updatedAt: "desc" },
      take: 15,
    }),
  ]);

  return NextResponse.json(
    serializeBigInt({
      files: files.map((f) => ({
        ...f,
        tags: f.fileTags.map((ft) => ft.tag),
      })),
      folders,
      history,
    })
  );
}

export async function DELETE() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await prisma.searchHistory.deleteMany({ where: { userId: user.id } });
  return NextResponse.json({ success: true });
}
