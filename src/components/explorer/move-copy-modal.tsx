"use client";

import React, { useEffect, useState } from "react";
import { Folder, X } from "lucide-react";
import type { FolderItem } from "@/types/academic";

export function MoveCopyModal({
  open,
  mode,
  title,
  onClose,
  onSubmit,
}: {
  open: boolean;
  mode: "move" | "copy";
  title: string;
  onClose: () => void;
  onSubmit: (targetFolderId: string | null) => Promise<void>;
}) {
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    fetch("/api/folders?includeAll=1")
      .then((r) => (r.ok ? r.json() : { folders: [] }))
      .then((d) => setFolders(d.folders || []))
      .catch(() => {});
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-5 shadow-2xl"
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold text-[var(--text-main)]">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[var(--text-secondary)] hover:text-[var(--text-main)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[var(--text-secondary)] mb-3">
          Choose destination folder:
        </p>

        <div className="max-h-64 overflow-y-auto space-y-1 border border-[var(--border-subtle)] rounded-xl p-2 bg-[var(--bg-secondary)]">
          <button
            type="button"
            onClick={() => setSelectedFolderId(null)}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-left ${
              selectedFolderId === null
                ? "bg-[#A78BFA]/20 text-[var(--text-main)] border border-[#A78BFA]/35"
                : "text-[var(--text-secondary)] hover:bg-white/[0.04]"
            }`}
          >
            <Folder className="w-4 h-4 text-[#A78BFA]" />
            <span>Root Academic Library</span>
          </button>

          {folders.map((folder) => (
            <button
              key={folder.id}
              type="button"
              onClick={() => setSelectedFolderId(folder.id)}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs text-left ${
                selectedFolderId === folder.id
                  ? "bg-[#A78BFA]/20 text-[var(--text-main)] border border-[#A78BFA]/35"
                  : "text-[var(--text-secondary)] hover:bg-white/[0.04]"
              }`}
            >
              <span className="inline-flex items-center gap-2.5 truncate">
                <Folder className="w-4 h-4 shrink-0" style={{ color: folder.color }} />
                <span className="truncate">{folder.name}</span>
              </span>
              {folder.semester && (
                <span className="text-[10px] opacity-70 shrink-0">
                  {folder.semester}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs border border-[var(--border-subtle)] text-[var(--text-secondary)]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={async () => {
              setSubmitting(true);
              await onSubmit(selectedFolderId);
              setSubmitting(false);
              onClose();
            }}
            className="px-4 py-2 rounded-lg text-xs font-medium bg-[#8B5CF6] hover:bg-[#7C3AED] text-white disabled:opacity-50"
          >
            {submitting
              ? "Working..."
              : mode === "move"
                ? "Move Here"
                : "Copy Here"}
          </button>
        </div>
      </div>
    </div>
  );
}
