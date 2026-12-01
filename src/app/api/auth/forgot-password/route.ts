import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const forgotSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
});

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`forgot:${ip}`, 8, 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: `Too many reset requests. Try again in ${limit.retryAfterSeconds}s.` },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = forgotSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid email" },
        { status: 400 }
      );
    }

    const profile = await prisma.profile.findUnique({
      where: { email: parsed.data.email },
      select: { id: true, email: true },
    });

    let resetUrl: string | undefined;
    if (profile) {
      const rawToken = crypto.randomBytes(32).toString("hex");
      const tokenHash = crypto
        .createHash("sha256")
        .update(rawToken)
        .digest("hex");

      await prisma.passwordResetToken.create({
        data: {
          userId: profile.id,
          tokenHash,
          expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
        },
      });

      // In local/non-SMTP setups, return a local reset path so the flow works end-to-end
      if (process.env.NODE_ENV !== "production" || !process.env.SMTP_HOST) {
        resetUrl = `/reset-password?token=${rawToken}`;
      }
    }

    return NextResponse.json({
      message:
        "If an account exists with that email, a password reset link has been generated.",
      ...(resetUrl ? { devResetUrl: resetUrl } : {}),
    });
  } catch {
    return NextResponse.json(
      { error: "Could not process password reset request." },
      { status: 500 }
    );
  }
}
