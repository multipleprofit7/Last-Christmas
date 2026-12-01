import { NextResponse } from "next/server";
import JSZip from "jszip";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readPrivateFile } from "@/lib/storage";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const { searchParams } = new URL(request.url);
  const archiveInfo = searchParams.get("archiveInfo") === "1";

  const file = await prisma.fileRecord.findFirst({
    where: { id, userId: user.id, isDeleted: false },
  });

  if (!file) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  try {
    const buffer = await readPrivateFile(file.storageKey);

    if (archiveInfo && file.extension === "zip") {
      const zip = await JSZip.loadAsync(buffer);
      const entries = Object.values(zip.files).map((entry) => {
        const internal = entry as JSZip.JSZipObject & {
          _data?: { uncompressedSize?: number };
        };
        return {
          name: entry.name,
          dir: entry.dir,
          date: entry.date,
          size: internal._data?.uncompressedSize ?? 0,
        };
      });
      return NextResponse.json({
        totalEntries: entries.length,
        entries: entries.slice(0, 200),
      });
    }

    const safeContentType =
      file.extension === "html"
        ? "text/plain; charset=utf-8" // Prevent stored XSS when rendering raw HTML in preview
        : file.mimeType;

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": safeContentType,
        "Content-Disposition": `inline; filename="${encodeURIComponent(file.name)}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Stored file could not be read." },
      { status: 404 }
    );
  }
}
