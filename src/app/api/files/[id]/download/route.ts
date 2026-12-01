import { NextResponse } from "next/server";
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
  const file = await prisma.fileRecord.findFirst({
    where: { id, userId: user.id, isDeleted: false },
  });

  if (!file) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  try {
    const buffer = await readPrivateFile(file.storageKey);
    await logActivity({
      userId: user.id,
      action: "DOWNLOADED",
      entityType: "FILE",
      entityId: file.id,
      entityName: file.name,
    });

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": file.mimeType || "application/octet-stream",
        "Content-Disposition": `attachment; filename="${encodeURIComponent(file.name)}"`,
        "Content-Length": String(buffer.length),
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "File binary missing from storage." },
      { status: 404 }
    );
  }
}
