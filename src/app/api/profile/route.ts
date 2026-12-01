import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getSessionUser,
  hashPassword,
  verifyPassword,
  signSessionToken,
  setSessionCookie,
  clearSessionCookie,
} from "@/lib/auth";
import { prisma, serializeBigInt } from "@/lib/prisma";
import { deletePrivateFile } from "@/lib/storage";

const updateProfileSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3)
    .max(30)
    .regex(/^[a-zA-Z0-9_.-]+$/)
    .toLowerCase()
    .optional(),
  email: z.string().trim().email().toLowerCase().optional(),
  fullName: z.string().trim().min(1).max(80).optional(),
  college: z.string().trim().max(120).nullable().optional(),
  department: z.string().trim().max(120).nullable().optional(),
  academicYear: z.string().trim().max(40).nullable().optional(),
  semester: z.string().trim().max(40).nullable().optional(),
  theme: z.enum(["dark", "light"]).optional(),
  defaultView: z.enum(["grid", "list"]).optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8).max(128).optional(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ user });
}

export async function PATCH(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid profile update" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const updateData: Record<string, unknown> = {};

    if (data.username && data.username !== user.username) {
      const taken = await prisma.profile.findUnique({
        where: { username: data.username },
        select: { id: true },
      });
      if (taken && taken.id !== user.id) {
        return NextResponse.json(
          { error: "Username is already taken." },
          { status: 409 }
        );
      }
      updateData.username = data.username;
    }

    if (data.email && data.email !== user.email) {
      const taken = await prisma.profile.findUnique({
        where: { email: data.email },
        select: { id: true },
      });
      if (taken && taken.id !== user.id) {
        return NextResponse.json(
          { error: "Email is already registered to another account." },
          { status: 409 }
        );
      }
      updateData.email = data.email;
    }

    if (data.newPassword) {
      if (!data.currentPassword) {
        return NextResponse.json(
          { error: "Current password is required to set a new password." },
          { status: 400 }
        );
      }
      const fullProfile = await prisma.profile.findUnique({
        where: { id: user.id },
        select: { passwordHash: true },
      });
      if (!fullProfile) {
        return NextResponse.json({ error: "Account not found" }, { status: 404 });
      }
      const valid = await verifyPassword(
        data.currentPassword,
        fullProfile.passwordHash
      );
      if (!valid) {
        return NextResponse.json(
          { error: "Current password is incorrect." },
          { status: 400 }
        );
      }
      updateData.passwordHash = await hashPassword(data.newPassword);
    }

    if (data.fullName !== undefined) updateData.fullName = data.fullName;
    if (data.college !== undefined) updateData.college = data.college;
    if (data.department !== undefined) updateData.department = data.department;
    if (data.academicYear !== undefined) updateData.academicYear = data.academicYear;
    if (data.semester !== undefined) updateData.semester = data.semester;
    if (data.theme !== undefined) updateData.theme = data.theme;
    if (data.defaultView !== undefined) updateData.defaultView = data.defaultView;

    const updated = await prisma.profile.update({
      where: { id: user.id },
      data: updateData,
      select: {
        id: true,
        email: true,
        username: true,
        fullName: true,
        avatarStorageKey: true,
        college: true,
        department: true,
        academicYear: true,
        semester: true,
        theme: true,
        defaultView: true,
        storageQuotaBytes: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (updateData.email || updateData.username) {
      const token = await signSessionToken({
        userId: updated.id,
        email: updated.email,
        username: updated.username,
      });
      await setSessionCookie(token);
    }

    return NextResponse.json({ user: serializeBigInt(updated) });
  } catch {
    return NextResponse.json(
      { error: "Failed to update profile." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const files = await prisma.fileRecord.findMany({
      where: { userId: user.id },
      select: { storageKey: true },
    });
    const versions = await prisma.fileVersion.findMany({
      where: { userId: user.id },
      select: { storageKey: true },
    });

    const keys = new Set<string>();
    files.forEach((f) => keys.add(f.storageKey));
    versions.forEach((v) => keys.add(v.storageKey));
    if (user.avatarStorageKey) keys.add(user.avatarStorageKey);

    await prisma.profile.delete({ where: { id: user.id } });

    await Promise.all(Array.from(keys).map((k) => deletePrivateFile(k)));
    await clearSessionCookie();

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Failed to delete account." },
      { status: 500 }
    );
  }
}
