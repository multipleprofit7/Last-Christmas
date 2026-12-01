"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Trash2, RotateCcw, Folder, AlertTriangle } from "lucide-react";
import { useWorkspace } from "@/components/providers/workspace-context";
import { useToast } from "@/components/providers/toast-provider";
import { FileIcon } from "@/components/explorer/file-icon";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { formatBytes, formatDateTime } from "@/lib/format";
import type { FileItem, FolderItem } from "@/types/academic";

export default function TrashPage() {
  const { refreshTick, triggerRefresh } = useWorkspace();
  const { toast } = useToast();

  const [files, setFiles] = useState<FileItem[]>([]);
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    action: "permanentDelete" | "emptyTrash";
    entityType?: "FILE" | "FOLDER";
    id?: string;
    name?: string;
  }>({ open: false, action: "emptyTrash" });

  const loadTrash = useCallback(async () => {
    try {
      const res = await fetch("/api/trash");
      if (res.ok) {
        const data = await res.json();
        setFiles(data.files || []);
        setFolders(data.folders || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/trash")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data) {
          setFiles(data.files || []);
          setFolders(data.folders || []);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshTick]);

  async function handleRestore(entityType: "FILE" | "FOLDER", id: string) {
    const res = await fetch("/api/trash", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "restore", entityType, id }),
    });
    if (res.ok) {
      toast({ title: "Restored from Trash", type: "success" });
      triggerRefresh();
      loadTrash();
    } else {
      toast({ title: "Failed to restore item", type: "error" });
    }
  }

  async function handleConfirm() {
    const res = await fetch("/api/trash", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: confirmState.action,
        entityType: confirmState.entityType,
        id: confirmState.id,
      }),
    });
    if (res.ok) {
      toast({
        title:
          confirmState.action === "emptyTrash"
            ? "Trash emptied permanently"
            : "Permanently deleted",
        type: "info",
      });
      triggerRefresh();
      loadTrash();
    }
    setConfirmState({ open: false, action: "emptyTrash" });
  }

  const isEmpty = files.length === 0 && folders.length === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">
            Trash &amp; Recovery
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            Restore deleted files and folders or permanently free up storage.
          </p>
        </div>

        {!isEmpty && (
          <button
            type="button"
            onClick={() =>
              setConfirmState({ open: true, action: "emptyTrash" })
            }
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#EF4444]/15 hover:bg-[#EF4444]/25 border border-[#EF4444]/35 text-xs font-medium text-[#EF4444] transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Empty Trash
          </button>
        )}
      </div>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : isEmpty ? (
        <div className="rounded-2xl bg-[var(--bg-card)] border border-dashed border-[var(--border-subtle)] py-16 text-center">
          <Trash2 className="w-10 h-10 text-[var(--text-secondary)] mx-auto mb-3 opacity-50" />
          <p className="text-base font-medium">Trash is empty</p>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Deleted files and folders will appear here for recovery.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {folders.length > 0 && (
            <div className="space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                Deleted Folders ({folders.length})
              </h2>
              <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)]">
                {folders.map((folder) => (
                  <div
                    key={folder.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Folder className="w-4 h-4 text-[#A78BFA] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">
                          {folder.name}
                        </p>
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          Deleted{" "}
                          {folder.deletedAt
                            ? formatDateTime(folder.deletedAt)
                            : "recently"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleRestore("FOLDER", folder.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#22C55E]/15 text-[#22C55E] text-xs font-medium hover:bg-[#22C55E]/25"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Restore
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            open: true,
                            action: "permanentDelete",
                            entityType: "FOLDER",
                            id: folder.id,
                            name: folder.name,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EF4444]/10 text-[#EF4444] text-xs font-medium hover:bg-[#EF4444]/20"
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Delete Forever
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {files.length > 0 && (
            <div className="space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                Deleted Files ({files.length})
              </h2>
              <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)]">
                {files.map((file) => (
                  <div
                    key={file.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FileIcon extension={file.extension} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">
                          {file.name}
                        </p>
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          {formatBytes(file.sizeBytes)} · Deleted{" "}
                          {file.deletedAt
                            ? formatDateTime(file.deletedAt)
                            : "recently"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleRestore("FILE", file.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#22C55E]/15 text-[#22C55E] text-xs font-medium hover:bg-[#22C55E]/25"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Restore
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            open: true,
                            action: "permanentDelete",
                            entityType: "FILE",
                            id: file.id,
                            name: file.name,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EF4444]/10 text-[#EF4444] text-xs font-medium hover:bg-[#EF4444]/20"
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Delete Forever
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmState.open}
        destructive
        title={
          confirmState.action === "emptyTrash"
            ? "Empty Trash permanently?"
            : `Permanently delete "${confirmState.name}"?`
        }
        description="This action cannot be undone. Stored file binaries will be erased permanently."
        confirmLabel="Delete Forever"
        onConfirm={handleConfirm}
        onCancel={() => setConfirmState({ open: false, action: "emptyTrash" })}
      />
    </div>
  );
}
