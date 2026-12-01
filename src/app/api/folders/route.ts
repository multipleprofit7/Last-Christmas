import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma, serializeBigInt } from "@/lib/prisma";
import { logActivity } from "@/lib/activity";

const createFolderSchema = z.object({
  name: z.string().trim().min(1, "Folder name is required").max(100),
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

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const parentId = searchParams.get("parentId");
  const includeAll = searchParams.get("includeAll") === "1";
  const category = searchParams.get("category");
  const sort = searchParams.get("sort") || "name";
  const order: "asc" | "desc" =
    searchParams.get("order") === "desc" ? "desc" : "asc";

  const where: Record<string, unknown> = {
    userId: user.id,
    isDeleted: false,
  };

  if (!includeAll) {
    where.parentId = parentId === "root" || !parentId ? null : parentId;
  }
  if (category && category !== "ALL") {
    where.category = category;
  }

  const orderBy =
    sort === "createdAt"
      ? { createdAt: order }
      : sort === "updatedAt"
        ? { updatedAt: order }
        : { name: order };

  const folders = await prisma.folder.findMany({
    where,
    orderBy,
    include: {
      _count: {
        select: {
          files: { where: { isDeleted: false } },
          children: { where: { isDeleted: false } },
        },
      },
      favorites: { where: { userId: user.id }, select: { id: true } },
    },
  });

  return NextResponse.json(
    serializeBigInt({
      folders: folders.map((f) => ({
        ...f,
        isFavorite: f.favorites.length > 0,
        fileCount: f._count.files,
        childCount: f._count.children,
      })),
    })
  );
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = createFolderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid folder data" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const parentId = data.parentId || null;

    if (parentId) {
      const parent = await prisma.folder.findFirst({
        where: { id: parentId, userId: user.id, isDeleted: false },
      });
      if (!parent) {
        return NextResponse.json(
          { error: "Parent folder not found." },
          { status: 404 }
        );
      }
    }

    const duplicate = await prisma.folder.findFirst({
      where: {
        userId: user.id,
        parentId,
        name: data.name,
        isDeleted: false,
      },
    });

    if (duplicate) {
      return NextResponse.json(
        { error: `A folder named "${data.name}" already exists here.` },
        { status: 409 }
      );
    }

    const folder = await prisma.folder.create({
      data: {
        userId: user.id,
        parentId,
        name: data.name,
        category: data.category || "OTHER_RESOURCES",
        college: data.college ?? user.college ?? null,
        department: data.department ?? user.department ?? null,
        academicYear: data.academicYear ?? user.academicYear ?? null,
        semester: data.semester ?? user.semester ?? null,
        subject: data.subject ?? null,
        practicalNumber: data.practicalNumber ?? null,
        assignmentNumber: data.assignmentNumber ?? null,
        color: data.color || "#A78BFA",
      },
      include: {
        _count: {
          select: { files: true, children: true },
        },
      },
    });

    await logActivity({
      userId: user.id,
      action: "FOLDER_CREATED",
      entityType: "FOLDER",
      entityId: folder.id,
      entityName: folder.name,
      details: folder.subject ? `Subject: ${folder.subject}` : undefined,
    });

    return NextResponse.json(
      serializeBigInt({
        folder: {
          ...folder,
          isFavorite: false,
          fileCount: 0,
          childCount: 0,
        },
      }),
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to create folder." },
      { status: 500 }
    );
  }
}
