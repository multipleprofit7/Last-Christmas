import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { put, get, del } from "@vercel/blob";

function isVercelBlobEnabled(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

function getStorageRoot(): string {
  const configured = process.env.STORAGE_DIR || ".storage";
  return path.resolve(/*turbopackIgnore: true*/ process.cwd(), configured);
}

function assertSafePath(targetPath: string): string {
  const root = getStorageRoot();
  const resolved = path.resolve(targetPath);
  if (!resolved.startsWith(root + path.sep) && resolved !== root) {
    throw new Error("Invalid storage path traversal attempt");
  }
  return resolved;
}

async function uploadToBlob(key: string, buffer: Buffer): Promise<string> {
  try {
    const result = await put(key, buffer, {
      access: "private",
      addRandomSuffix: false,
    });
    return `blob-priv:${result.url}`;
  } catch {
    // Fallback if the user's Vercel Blob store was provisioned as public
    const result = await put(key, buffer, {
      access: "public",
      addRandomSuffix: true,
    });
    return `blob-pub:${result.url}`;
  }
}

export async function savePrivateFile(
  userId: string,
  buffer: Buffer,
  extension: string
): Promise<string> {
  const safeExt = extension.replace(/[^a-z0-9]/gi, "").toLowerCase() || "bin";
  const key = path.posix.join(
    "users",
    userId,
    `${crypto.randomUUID()}.${safeExt}`
  );

  if (isVercelBlobEnabled()) {
    return uploadToBlob(key, buffer);
  }

  const fullPath = assertSafePath(
    path.join(/*turbopackIgnore: true*/ getStorageRoot(), key)
  );
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, buffer);
  return key;
}

export async function saveAvatarFile(
  userId: string,
  buffer: Buffer,
  extension: string
): Promise<string> {
  const safeExt = extension.replace(/[^a-z0-9]/gi, "").toLowerCase() || "png";
  const key = path.posix.join(
    "avatars",
    userId,
    `${crypto.randomUUID()}.${safeExt}`
  );

  if (isVercelBlobEnabled()) {
    return uploadToBlob(key, buffer);
  }

  const fullPath = assertSafePath(
    path.join(/*turbopackIgnore: true*/ getStorageRoot(), key)
  );
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, buffer);
  return key;
}

export async function readPrivateFile(storageKey: string): Promise<Buffer> {
  if (storageKey.startsWith("blob-priv:")) {
    const url = storageKey.slice("blob-priv:".length);
    const res = await get(url, { access: "private" });
    if (!res || res.statusCode !== 200 || !res.stream) {
      throw new Error("Private blob not found");
    }
    return Buffer.from(await new Response(res.stream).arrayBuffer());
  }

  if (storageKey.startsWith("blob-pub:") || storageKey.startsWith("https://")) {
    const url = storageKey.startsWith("blob-pub:")
      ? storageKey.slice("blob-pub:".length)
      : storageKey;
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error("Blob fetch failed");
    }
    return Buffer.from(await res.arrayBuffer());
  }

  const fullPath = assertSafePath(
    path.join(/*turbopackIgnore: true*/ getStorageRoot(), storageKey)
  );
  return fs.readFile(fullPath);
}

export async function deletePrivateFile(storageKey: string): Promise<void> {
  if (
    storageKey.startsWith("blob-priv:") ||
    storageKey.startsWith("blob-pub:") ||
    storageKey.startsWith("https://")
  ) {
    const url = storageKey
      .replace(/^blob-priv:/, "")
      .replace(/^blob-pub:/, "");
    try {
      await del(url);
    } catch {
      // ignore already-deleted blob
    }
    return;
  }

  try {
    const fullPath = assertSafePath(
      path.join(/*turbopackIgnore: true*/ getStorageRoot(), storageKey)
    );
    await fs.unlink(fullPath);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code !== "ENOENT") {
      throw err;
    }
  }
}
