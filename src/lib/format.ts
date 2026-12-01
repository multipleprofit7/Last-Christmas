import { ACADEMIC_CATEGORIES, ALLOWED_PROGRAMMING_EXTENSIONS } from "@/lib/constants";

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const idx = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  );
  const val = bytes / Math.pow(1024, idx);
  return `${val >= 10 || idx === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`;
}

export function formatDate(dateInput: string | Date): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatDateTime(dateInput: string | Date): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatRelativeTime(dateInput: string | Date): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const diffMs = Date.now() - date.getTime();
  const sec = Math.floor(diffMs / 1000);
  if (sec < 60) return "Just now";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(date);
}

export function getCategoryMeta(categoryId: string) {
  return (
    ACADEMIC_CATEGORIES.find((c) => c.id === categoryId) ??
    ACADEMIC_CATEGORIES[ACADEMIC_CATEGORIES.length - 1]
  );
}

export function isCodeExtension(ext: string): boolean {
  return (ALLOWED_PROGRAMMING_EXTENSIONS as readonly string[]).includes(
    ext.toLowerCase()
  );
}

export function isImageExtension(ext: string): boolean {
  return ["png", "jpg", "jpeg"].includes(ext.toLowerCase());
}

export function isPdfExtension(ext: string): boolean {
  return ext.toLowerCase() === "pdf";
}

export function isTextExtension(ext: string): boolean {
  return ext.toLowerCase() === "txt";
}

export function isArchiveExtension(ext: string): boolean {
  return ["zip", "rar"].includes(ext.toLowerCase());
}
