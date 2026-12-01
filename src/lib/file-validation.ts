import crypto from "crypto";
import {
  ALL_ALLOWED_EXTENSIONS,
  ALLOWED_PROGRAMMING_EXTENSIONS,
  EXTENSION_TO_LANGUAGE,
  getMaxUploadSizeBytes,
} from "@/lib/constants";

export interface ValidatedFileResult {
  valid: boolean;
  error?: string;
  extension: string;
  mimeType: string;
  checksumSha256: string;
  detectedLanguage: string | null;
}

const MIME_BY_EXTENSION: Record<string, string> = {
  c: "text/x-csrc",
  cpp: "text/x-c++src",
  py: "text/x-python",
  java: "text/x-java-source",
  js: "application/javascript",
  html: "text/html",
  css: "text/css",
  sql: "application/sql",
  asm: "text/x-asm",
  ipynb: "application/x-ipynb+json",
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  txt: "text/plain",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  zip: "application/zip",
  rar: "application/vnd.rar",
};

function startsWithBytes(buf: Buffer, sig: number[]): boolean {
  if (buf.length < sig.length) return false;
  for (let i = 0; i < sig.length; i++) {
    if (buf[i] !== sig[i]) return false;
  }
  return true;
}

function hasDangerousExecutableMagic(buf: Buffer): boolean {
  // Windows PE ("MZ"), Linux ELF ("\x7FELF"), Mach-O
  if (startsWithBytes(buf, [0x4d, 0x5a])) return true;
  if (startsWithBytes(buf, [0x7f, 0x45, 0x4c, 0x46])) return true;
  if (startsWithBytes(buf, [0xfe, 0xed, 0xfa, 0xce])) return true;
  if (startsWithBytes(buf, [0xcf, 0xfa, 0xed, 0xfe])) return true;
  return false;
}

function isProbablyValidUtf8Text(buf: Buffer): boolean {
  // Reject NUL bytes which indicate binary payloads disguised as text/code
  for (let i = 0; i < Math.min(buf.length, 65536); i++) {
    if (buf[i] === 0x00) return false;
  }
  return true;
}

export function detectProgrammingLanguage(
  ext: string,
  contentPreview?: string
): string | null {
  const lower = ext.toLowerCase();
  if (EXTENSION_TO_LANGUAGE[lower]) {
    return EXTENSION_TO_LANGUAGE[lower];
  }
  if (contentPreview && lower === "txt") {
    if (/^\s*#include\s*<iostream>/m.test(contentPreview)) return "C++";
    if (/^\s*#include\s*<stdio\.h>/m.test(contentPreview)) return "C";
    if (/^\s*def\s+\w+\s*\(/m.test(contentPreview)) return "Python";
    if (/^\s*SELECT\s+.+\s+FROM\s+/im.test(contentPreview)) return "SQL";
  }
  return null;
}

export function validateUploadedBuffer(
  fileName: string,
  buffer: Buffer
): ValidatedFileResult {
  const dotIdx = fileName.lastIndexOf(".");
  const ext = dotIdx >= 0 ? fileName.slice(dotIdx + 1).toLowerCase().trim() : "";

  if (!ext || !(ALL_ALLOWED_EXTENSIONS as readonly string[]).includes(ext)) {
    return {
      valid: false,
      error: `Unsupported file type ".${ext || "unknown"}". Allowed formats: ${ALL_ALLOWED_EXTENSIONS.map((e) => `.${e}`).join(", ")}.`,
      extension: ext,
      mimeType: "application/octet-stream",
      checksumSha256: "",
      detectedLanguage: null,
    };
  }

  const maxSize = getMaxUploadSizeBytes();
  if (buffer.length === 0) {
    return {
      valid: false,
      error: "File is empty (0 bytes).",
      extension: ext,
      mimeType: MIME_BY_EXTENSION[ext] || "application/octet-stream",
      checksumSha256: "",
      detectedLanguage: null,
    };
  }

  if (buffer.length > maxSize) {
    return {
      valid: false,
      error: `File exceeds the maximum upload limit of ${Math.round(maxSize / (1024 * 1024))} MB.`,
      extension: ext,
      mimeType: MIME_BY_EXTENSION[ext] || "application/octet-stream",
      checksumSha256: "",
      detectedLanguage: null,
    };
  }

  // Always block native executables regardless of extension
  if (hasDangerousExecutableMagic(buffer)) {
    return {
      valid: false,
      error: "Security check failed: executable binary signatures are not allowed.",
      extension: ext,
      mimeType: "application/octet-stream",
      checksumSha256: "",
      detectedLanguage: null,
    };
  }

  // Magic-byte verification for binary containers & media
  if (ext === "pdf") {
    if (!startsWithBytes(buffer, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
      return {
        valid: false,
        error: "Invalid PDF file: file signature does not match %PDF-.",
        extension: ext,
        mimeType: MIME_BY_EXTENSION[ext],
        checksumSha256: "",
        detectedLanguage: null,
      };
    }
  } else if (ext === "png") {
    if (!startsWithBytes(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
      return {
        valid: false,
        error: "Invalid PNG image: magic bytes do not match PNG header.",
        extension: ext,
        mimeType: MIME_BY_EXTENSION[ext],
        checksumSha256: "",
        detectedLanguage: null,
      };
    }
  } else if (ext === "jpg" || ext === "jpeg") {
    if (!startsWithBytes(buffer, [0xff, 0xd8, 0xff])) {
      return {
        valid: false,
        error: "Invalid JPEG image: magic bytes do not match JPEG header.",
        extension: ext,
        mimeType: MIME_BY_EXTENSION[ext],
        checksumSha256: "",
        detectedLanguage: null,
      };
    }
  } else if (ext === "zip" || ext === "docx" || ext === "pptx") {
    const isPk =
      startsWithBytes(buffer, [0x50, 0x4b, 0x03, 0x04]) ||
      startsWithBytes(buffer, [0x50, 0x4b, 0x05, 0x06]);
    if (!isPk) {
      return {
        valid: false,
        error: `Invalid .${ext} file: expected ZIP/OOXML archive header.`,
        extension: ext,
        mimeType: MIME_BY_EXTENSION[ext],
        checksumSha256: "",
        detectedLanguage: null,
      };
    }
  } else if (ext === "doc" || ext === "ppt") {
    const isOle2 = startsWithBytes(buffer, [
      0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1,
    ]);
    if (!isOle2) {
      return {
        valid: false,
        error: `Invalid .${ext} file: expected legacy Office compound document header.`,
        extension: ext,
        mimeType: MIME_BY_EXTENSION[ext],
        checksumSha256: "",
        detectedLanguage: null,
      };
    }
  } else if (ext === "rar") {
    if (!startsWithBytes(buffer, [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07])) {
      return {
        valid: false,
        error: "Invalid RAR archive: magic bytes do not match RAR header.",
        extension: ext,
        mimeType: MIME_BY_EXTENSION[ext],
        checksumSha256: "",
        detectedLanguage: null,
      };
    }
  } else {
    // Text & programming files
    if (!isProbablyValidUtf8Text(buffer)) {
      return {
        valid: false,
        error: `Security check failed: .${ext} file contains binary NUL bytes.`,
        extension: ext,
        mimeType: MIME_BY_EXTENSION[ext] || "text/plain",
        checksumSha256: "",
        detectedLanguage: null,
      };
    }

    if (ext === "ipynb") {
      try {
        const parsed = JSON.parse(buffer.toString("utf8"));
        if (typeof parsed !== "object" || parsed === null || !("cells" in parsed || "nbformat" in parsed)) {
          return {
            valid: false,
            error: "Invalid .ipynb file: valid Jupyter Notebook JSON structure is required.",
            extension: ext,
            mimeType: MIME_BY_EXTENSION[ext],
            checksumSha256: "",
            detectedLanguage: null,
          };
        }
      } catch {
        return {
          valid: false,
          error: "Invalid .ipynb file: malformed JSON.",
          extension: ext,
          mimeType: MIME_BY_EXTENSION[ext],
          checksumSha256: "",
          detectedLanguage: null,
        };
      }
    }
  }

  const checksumSha256 = crypto.createHash("sha256").update(buffer).digest("hex");
  const isText =
    ext === "txt" ||
    (ALLOWED_PROGRAMMING_EXTENSIONS as readonly string[]).includes(ext);
  const preview = isText ? buffer.subarray(0, 4096).toString("utf8") : undefined;

  return {
    valid: true,
    extension: ext,
    mimeType: MIME_BY_EXTENSION[ext] || "application/octet-stream",
    checksumSha256,
    detectedLanguage: detectProgrammingLanguage(ext, preview),
  };
}
