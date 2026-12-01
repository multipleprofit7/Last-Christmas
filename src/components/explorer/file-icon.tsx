import React from "react";
import {
  FileCode2,
  FileText,
  FileArchive,
  FileImage,
  Presentation,
  File,
} from "lucide-react";
import { isCodeExtension, isImageExtension, isArchiveExtension } from "@/lib/format";

export function FileIcon({
  fileId,
  extension,
  name,
  showThumbnail = false,
  size = "md",
}: {
  fileId?: string;
  extension: string;
  name?: string;
  showThumbnail?: boolean;
  size?: "sm" | "md" | "lg";
}) {
  const ext = extension.toLowerCase();
  const boxClass =
    size === "sm"
      ? "w-8 h-8 rounded-lg"
      : size === "lg"
        ? "w-12 h-12 rounded-xl"
        : "w-10 h-10 rounded-xl";
  const iconClass =
    size === "sm" ? "w-4 h-4" : size === "lg" ? "w-6 h-6" : "w-5 h-5";

  if (showThumbnail && fileId && isImageExtension(ext)) {
    return (
      <div
        className={`${boxClass} overflow-hidden border border-[var(--border-subtle)] bg-[#09090F] shrink-0`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/api/files/${fileId}/content`}
          alt={name || "Preview"}
          className="w-full h-full object-cover"
          loading="lazy"
        />
      </div>
    );
  }

  if (isCodeExtension(ext)) {
    return (
      <div
        className={`${boxClass} bg-[#A78BFA]/12 border border-[#A78BFA]/25 flex items-center justify-center text-[#A78BFA] shrink-0`}
      >
        <FileCode2 className={iconClass} />
      </div>
    );
  }

  if (isImageExtension(ext)) {
    return (
      <div
        className={`${boxClass} bg-[#38BDF8]/12 border border-[#38BDF8]/25 flex items-center justify-center text-[#38BDF8] shrink-0`}
      >
        <FileImage className={iconClass} />
      </div>
    );
  }

  if (ext === "ppt" || ext === "pptx") {
    return (
      <div
        className={`${boxClass} bg-[#EC4899]/12 border border-[#EC4899]/25 flex items-center justify-center text-[#EC4899] shrink-0`}
      >
        <Presentation className={iconClass} />
      </div>
    );
  }

  if (isArchiveExtension(ext)) {
    return (
      <div
        className={`${boxClass} bg-[#F59E0B]/12 border border-[#F59E0B]/25 flex items-center justify-center text-[#F59E0B] shrink-0`}
      >
        <FileArchive className={iconClass} />
      </div>
    );
  }

  if (["pdf", "doc", "docx", "txt"].includes(ext)) {
    return (
      <div
        className={`${boxClass} bg-[#22C55E]/12 border border-[#22C55E]/25 flex items-center justify-center text-[#22C55E] shrink-0`}
      >
        <FileText className={iconClass} />
      </div>
    );
  }

  return (
    <div
      className={`${boxClass} bg-white/[0.06] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-secondary)] shrink-0`}
    >
      <File className={iconClass} />
    </div>
  );
}
