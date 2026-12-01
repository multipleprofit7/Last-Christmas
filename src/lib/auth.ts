import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { prisma, serializeBigInt } from "@/lib/prisma";
import { getDefaultStorageQuotaBytes } from "@/lib/constants";

const SESSION_COOKIE_NAME = "lc_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET ||
    "last-christmas-dev-secret-change-in-production-9f8e7d6c5b4a3210";
  return new TextEncoder().encode(secret);
}

export interface SessionPayload {
  userId: string;
  email: string;
  username: string;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    email: payload.email,
    username: payload.username,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getJwtSecret());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (
      !payload.sub ||
      typeof payload.email !== "string" ||
      typeof payload.username !== "string"
    ) {
      return null;
    }
    return {
      userId: payload.sub,
      email: payload.email,
      username: payload.username,
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.FORCE_SECURE_COOKIE === "true",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

const DEFAULT_VAULT_EMAIL = "vault@lastchristmas.local";

export async function getOrCreateDefaultVaultProfile() {
  const existing = await prisma.profile.findUnique({
    where: { email: DEFAULT_VAULT_EMAIL },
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

  if (existing) {
    return serializeBigInt(existing);
  }

  const passwordHash = await hashPassword("LastChristmasVault#2026");
  const created = await prisma.profile.upsert({
    where: { email: DEFAULT_VAULT_EMAIL },
    update: {},
    create: {
      email: DEFAULT_VAULT_EMAIL,
      username: "academic_vault",
      fullName: "Winter Academic Vault",
      passwordHash,
      college: "College",
      department: "Computer Science",
      academicYear: "Second Year",
      semester: "Semester 3",
      storageQuotaBytes: BigInt(getDefaultStorageQuotaBytes()),
    },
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

  // Provision a direct default folder for immediate code uploads
  const existingRootFolder = await prisma.folder.findFirst({
    where: { userId: created.id, parentId: null, isDeleted: false },
  });
  if (!existingRootFolder) {
    await prisma.folder.create({
      data: {
        userId: created.id,
        name: "Code & Practicals Vault",
        category: "PROGRAMMING_CODES",
        subject: "General",
        color: "#E5C158",
      },
    });
  }

  return serializeBigInt(created);
}

export async function getSessionUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (token) {
    const decoded = await verifySessionToken(token);
    if (decoded) {
      const profile = await prisma.profile.findUnique({
        where: { id: decoded.userId },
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
      if (profile) return serializeBigInt(profile);
    }
  }

  // Direct open workspace access without signup requirement
  return getOrCreateDefaultVaultProfile();
}

export function getSessionCookieName() {
  return SESSION_COOKIE_NAME;
}
