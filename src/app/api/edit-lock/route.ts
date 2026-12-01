import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { getSessionUser, hashPassword, verifyPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const EDIT_LOCK_COOKIE = "lc_edit_unlocked";

const actionSchema = z.object({
  action: z.enum(["unlock", "lock", "setPin"]),
  pin: z.string().max(64).optional(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const profile = await prisma.profile.findUnique({
    where: { id: user.id },
    select: { editPinHash: true },
  });

  const cookieStore = await cookies();
  const unlocked = cookieStore.get(EDIT_LOCK_COOKIE)?.value === "1";

  return NextResponse.json({
    hasPin: Boolean(profile?.editPinHash),
    unlocked,
  });
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = actionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const profile = await prisma.profile.findUnique({
      where: { id: user.id },
      select: { editPinHash: true },
    });

    const cookieStore = await cookies();
    const { action, pin } = parsed.data;

    if (action === "lock") {
      if (pin && pin.trim().length > 0) {
        const newHash = await hashPassword(pin.trim());
        await prisma.profile.update({
          where: { id: user.id },
          data: { editPinHash: newHash },
        });
      }
      cookieStore.delete(EDIT_LOCK_COOKIE);
      return NextResponse.json({
        unlocked: false,
        hasPin: Boolean(pin?.trim() || profile?.editPinHash),
      });
    }

    if (action === "setPin") {
      const trimmed = (pin || "").trim();
      await prisma.profile.update({
        where: { id: user.id },
        data: { editPinHash: trimmed ? await hashPassword(trimmed) : null },
      });
      return NextResponse.json({
        hasPin: Boolean(trimmed),
        unlocked: cookieStore.get(EDIT_LOCK_COOKIE)?.value === "1",
      });
    }

    // action === "unlock"
    if (profile?.editPinHash) {
      if (!pin || !(await verifyPassword(pin.trim(), profile.editPinHash))) {
        return NextResponse.json(
          { error: "Incorrect edit passcode." },
          { status: 403 }
        );
      }
    }

    cookieStore.set(EDIT_LOCK_COOKIE, "1", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.FORCE_SECURE_COOKIE === "true",
      path: "/",
      maxAge: 60 * 60 * 12,
    });

    return NextResponse.json({
      unlocked: true,
      hasPin: Boolean(profile?.editPinHash),
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to update edit lock." },
      { status: 500 }
    );
  }
}
