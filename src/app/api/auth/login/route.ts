import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma, serializeBigInt } from "@/lib/prisma";
import {
  verifyPassword,
  signSessionToken,
  setSessionCookie,
} from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Email or username is required").toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`login:${ip}`, 15, 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: `Too many login attempts. Please wait ${limit.retryAfterSeconds}s.` },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid credentials" },
        { status: 400 }
      );
    }

    const { identifier, password } = parsed.data;

    const profile = await prisma.profile.findFirst({
      where: {
        OR: [{ email: identifier }, { username: identifier }],
      },
    });

    if (!profile) {
      return NextResponse.json(
        { error: "Invalid email/username or password." },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(password, profile.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Invalid email/username or password." },
        { status: 401 }
      );
    }

    const token = await signSessionToken({
      userId: profile.id,
      email: profile.email,
      username: profile.username,
    });
    await setSessionCookie(token);

    return NextResponse.json({
      user: serializeBigInt({
        id: profile.id,
        email: profile.email,
        username: profile.username,
        fullName: profile.fullName,
        theme: profile.theme,
        defaultView: profile.defaultView,
        storageQuotaBytes: profile.storageQuotaBytes,
      }),
    });
  } catch {
    return NextResponse.json(
      { error: "Authentication failed. Please try again." },
      { status: 500 }
    );
  }
}
