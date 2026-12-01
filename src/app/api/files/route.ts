import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma, serializeBigInt } from "@/lib/prisma";
import { readPrivateFile } from "@/lib/storage";
import { isCodeExtension, isTextExtension } from "@/lib/format";

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const folderId = searchParams.get("folderId");
  const category = searchParams.get("category");
  const subject = searchParams.get("subject");
  const semester = searchParams.get("semester");
  const extension = searchParams.get("extension");
  const programmingLanguage = searchParams.get("programmingLanguage");
  const dateFrom = searchParams.get("dateFrom");
  const dateTo = searchParams.get("dateTo");
  const q = searchParams.get("q")?.trim();
  const tag = searchParams.get("tag")?.trim();
  const recentOnly = searchParams.get("recentOnly") === "1";
  const sort = searchParams.get("sort") || "createdAt";
  const order = searchParams.get("order") === "asc" ? "asc" : "desc";
  const includeSnippets = searchParams.get("includeSnippets") === "1";
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") || 50)));

  const where: Record<string, unknown> = {
    userId: user.id,
    isDeleted: false,
  };

  if (folderId === "root") {
    where.folderId = null;
  } else if (folderId) {
    where.folderId = folderId;
  }

  if (category && category !== "ALL") {
    if (category === "NOTES_AND_DOCS") {
      where.category = { in: ["NOTES", "PRESENTATIONS"] };
    } else {
      where.category = category;
    }
  }

  if (subject && subject !== "ALL") {
    where.subject = subject;
  }
  if (semester && semester !== "ALL") {
    where.semester = semester;
  }
  if (extension && extension !== "ALL") {
    where.extension = extension.toLowerCase().replace(/^\./, "");
  }
  if (programmingLanguage && programmingLanguage !== "ALL") {
    where.programmingLanguage = programmingLanguage;
  }

  if (dateFrom || dateTo) {
    where.createdAt = {
      ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
      ...(dateTo ? { lte: new Date(`${dateTo}T23:59:59.999Z`) } : {}),
    };
  }

  if (recentOnly) {
    where.lastOpenedAt = { not: null };
  }

  if (tag) {
    where.fileTags = {
      some: {
        tag: {
          name: tag.toLowerCase(),
        },
      },
    };
  }

  if (q) {
    where.OR = [
      { name: { contains: q } },
      { originalName: { contains: q } },
      { subject: { contains: q } },
      { description: { contains: q } },
      { practicalNumber: { contains: q } },
      { assignmentNumber: { contains: q } },
      { experimentTitle: { contains: q } },
      { programmingLanguage: { contains: q } },
    ];
  }

  const orderBy = recentOnly
    ? { lastOpenedAt: "desc" as const }
    : sort === "name"
      ? { name: order as "asc" | "desc" }
      : sort === "updatedAt"
        ? { updatedAt: order as "asc" | "desc" }
        : sort === "sizeBytes"
          ? { sizeBytes: order as "asc" | "desc" }
          : sort === "extension"
            ? { extension: order as "asc" | "desc" }
            : { createdAt: order as "asc" | "desc" };

  const [total, files, allUserMeta] = await Promise.all([
    prisma.fileRecord.count({ where }),
    prisma.fileRecord.findMany({
      where,
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
      include: {
        folder: { select: { id: true, name: true } },
        favorites: { where: { userId: user.id }, select: { id: true } },
        fileTags: { include: { tag: true } },
      },
    }),
    prisma.fileRecord.findMany({
      where: { userId: user.id, isDeleted: false },
      select: {
        subject: true,
        semester: true,
        extension: true,
        programmingLanguage: true,
      },
    }),
  ]);

  const filterOptions = {
    subjects: Array.from(
      new Set(allUserMeta.map((m) => m.subject).filter(Boolean))
    ).sort() as string[],
    semesters: Array.from(
      new Set(allUserMeta.map((m) => m.semester).filter(Boolean))
    ).sort() as string[],
    extensions: Array.from(
      new Set(allUserMeta.map((m) => m.extension).filter(Boolean))
    ).sort() as string[],
    languages: Array.from(
      new Set(allUserMeta.map((m) => m.programmingLanguage).filter(Boolean))
    ).sort() as string[],
  };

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
      files: enrichedFiles,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      filterOptions,
    })
  );
}
