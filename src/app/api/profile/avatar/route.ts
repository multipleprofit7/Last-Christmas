import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  saveAvatarFile,
  readPrivateFile,
  deletePrivateFile,
} from "@/lib/storage";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!user.avatarStorageKey) {
    return NextResponse.json({ error: "No avatar uploaded" }, { status: 404 });
  }

  try {
    const buf = await readPrivateFile(user.avatarStorageKey);
    const ext = user.avatarStorageKey.split(".").pop()?.toLowerCase();
    const contentType = ext === "png" ? "image/png" : "image/jpeg";
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch {
    return NextResponse.json({ error: "Avatar file not found" }, { status: 404 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("avatar");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No image file provided" }, { status: 400 });
    }

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Avatar image must be smaller than 5 MB" },
        { status: 400 }
      );
    }

    const buf = Buffer.from(await file.arrayBuffer());
    const isPng =
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47;
    const isJpeg =
      buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;

    if (!isPng && !isJpeg) {
      return NextResponse.json(
        { error: "Avatar must be a valid PNG or JPEG image." },
        { status: 400 }
      );
    }

    const ext = isPng ? "png" : "jpg";
    const newKey = await saveAvatarFile(user.id, buf, ext);

    if (user.avatarStorageKey) {
      await deletePrivateFile(user.avatarStorageKey);
    }

    await prisma.profile.update({
      where: { id: user.id },
      data: { avatarStorageKey: newKey },
    });

    return NextResponse.json({ success: true, avatarStorageKey: newKey });
  } catch {
    return NextResponse.json(
      { error: "Failed to upload avatar" },
      { status: 500 }
    );
  }
}
