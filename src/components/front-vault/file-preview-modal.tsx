"use client";

import React from "react";
import Link from "next/link";
import { X, ExternalLink, Star, Download } from "lucide-react";
import { DocumentPreview } from "@/components/preview/document-preview";
import { formatBytes, formatDateTime, getCategoryMeta } from "@/lib/format";
import type { FileItem } from "@/types/academic";

export function FilePreviewModal({
  file,
  open,
  onClose,
  onToggleFavorite,
}: {
  file: FileItem | null;
  open: boolean;
  onClose: () => void;
  onToggleFavorite: (file: FileItem) => void;
}) {
  if (!open || !file) return null;
  const cat = getCategoryMeta(file.category);

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[92vh] rounded-2xl bg-[#111622] border border-[#263042] shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[#263042] bg-[#0B0F17]">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h3 className="text-base font-semibold text-[#F8FAFC] truncate">
                {file.name}
              </h3>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#1E293B] border border-[#3B82F6]/35 text-[#60A5FA]">
                {cat.label}
              </span>
            </div>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              {[
                file.subject,
                file.programmingLanguage,
                formatBytes(file.sizeBytes),
                `Modified ${formatDateTime(file.updatedAt)}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleFavorite(file)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs ${
                file.isFavorite
                  ? "border-[#3B82F6]/50 bg-[#2563EB]/15 text-[#60A5FA]"
                  : "border-[#263042] text-[#94A3B8] hover:text-[#F8FAFC]"
              }`}
            >
              <Star
                className="w-3.5 h-3.5"
                fill={file.isFavorite ? "currentColor" : "none"}
              />
              {file.isFavorite ? "Favorited" : "Favorite"}
            </button>
            <a
              href={`/api/files/${file.id}/download`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium"
            >
              <Download className="w-3.5 h-3.5" />
              Download
            </a>
            <Link
              href={`/dashboard/files/${file.id}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#263042] text-xs text-[#60A5FA] hover:bg-[#1A2332]"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Full Page
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#A4B0A6] hover:text-[#F5F5F0]"
              aria-label="Close preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          <DocumentPreview file={file} />
        </div>
      </div>
    </div>
  );
}
