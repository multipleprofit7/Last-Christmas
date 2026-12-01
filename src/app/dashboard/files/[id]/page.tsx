"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronRight,
  Download,
  Edit3,
  Star,
  Trash2,
  FolderInput,
  Copy,
  History,
  Tag as TagIcon,
} from "lucide-react";
import { DocumentPreview } from "@/components/preview/document-preview";
import { FileMetadataModal } from "@/components/explorer/file-metadata-modal";
import { MoveCopyModal } from "@/components/explorer/move-copy-modal";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useWorkspace } from "@/components/providers/workspace-context";
import { useToast } from "@/components/providers/toast-provider";
import {
  formatBytes,
  formatDateTime,
  getCategoryMeta,
} from "@/lib/format";
import type { FileItem } from "@/types/academic";

export default function FilePreviewPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { triggerRefresh } = useWorkspace();
  const { toast } = useToast();

  const [file, setFile] = useState<FileItem | null>(null);
  const [breadcrumbs, setBreadcrumbs] = useState<
    Array<{ id: string; name: string }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [moveCopy, setMoveCopy] = useState<{
    open: boolean;
    mode: "move" | "copy";
  }>({ open: false, mode: "move" });
  const [deleteOpen, setDeleteOpen] = useState(false);

  const fetchFile = useCallback(
    async (recordOpen = false) => {
      try {
        const res = await fetch(
          `/api/files/${params.id}${recordOpen ? "?open=1" : ""}`
        );
        if (!res.ok) {
          setNotFound(true);
          return;
        }
        const data = await res.json();
        setFile(data.file);
        setBreadcrumbs(data.breadcrumbs || []);
      } finally {
        setLoading(false);
      }
    },
    [params.id]
  );

  useEffect(() => {
    fetchFile(true);
  }, [fetchFile]);

  async function handleToggleFavorite() {
    if (!file) return;
    const res = await fetch("/api/favorites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileId: file.id }),
    });
    if (res.ok) {
      const d = await res.json();
      setFile({ ...file, isFavorite: d.isFavorite });
    }
  }

  async function handleDelete() {
    if (!file) return;
    const res = await fetch(`/api/files/${file.id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ title: "Moved file to Trash", type: "info" });
      triggerRefresh();
      router.push("/dashboard/files");
    }
  }

  async function handleMoveOrCopy(targetFolderId: string | null) {
    if (!file) return;
    if (moveCopy.mode === "move") {
      const res = await fetch(`/api/files/${file.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ folderId: targetFolderId }),
      });
      if (res.ok) {
        toast({ title: "Moved file", type: "success" });
        fetchFile(false);
        triggerRefresh();
      }
    } else {
      const res = await fetch(`/api/files/${file.id}/copy`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ folderId: targetFolderId }),
      });
      if (res.ok) {
        toast({ title: "File copied", type: "success" });
        triggerRefresh();
      }
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-[460px] w-full rounded-2xl" />
      </div>
    );
  }

  if (notFound || !file) {
    return (
      <div className="py-16 text-center">
        <p className="text-base font-medium">File not found</p>
        <p className="text-xs text-[var(--text-secondary)] mt-1">
          This resource may have been moved to Trash or does not exist.
        </p>
        <Link
          href="/dashboard/files"
          className="mt-4 inline-flex items-center gap-1.5 text-xs text-[#A78BFA] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to All Files
        </Link>
      </div>
    );
  }

  const cat = getCategoryMeta(file.category);

  return (
    <div className="space-y-5">
      {/* Breadcrumbs */}
      <nav className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] flex-wrap">
        <Link href="/dashboard/files" className="hover:text-[var(--text-main)]">
          All Files
        </Link>
        {breadcrumbs.map((b) => (
          <React.Fragment key={b.id}>
            <ChevronRight className="w-3.5 h-3.5 opacity-60" />
            <Link
              href={`/dashboard/folders/${b.id}`}
              className="hover:text-[var(--text-main)]"
            >
              {b.name}
            </Link>
          </React.Fragment>
        ))}
        <ChevronRight className="w-3.5 h-3.5 opacity-60" />
        <span className="text-[var(--text-main)] font-medium truncate">
          {file.name}
        </span>
      </nav>

      {/* Top Header Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight truncate">
              {file.name}
            </h1>
            <span
              className="text-[11px] px-2.5 py-0.5 rounded-full font-medium"
              style={{
                backgroundColor: `${cat.color}18`,
                color: cat.color,
                border: `1px solid ${cat.color}40`,
              }}
            >
              {cat.label}
            </span>
          </div>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            {formatBytes(file.sizeBytes)} · Uploaded{" "}
            {formatDateTime(file.createdAt)} · Version v{file.version}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleToggleFavorite}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium ${
              file.isFavorite
                ? "border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]"
                : "border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)]"
            }`}
          >
            <Star
              className="w-3.5 h-3.5"
              fill={file.isFavorite ? "currentColor" : "none"}
            />
            {file.isFavorite ? "Favorited" : "Favorite"}
          </button>

          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] text-xs font-medium hover:border-[#A78BFA]/40"
          >
            <Edit3 className="w-3.5 h-3.5 text-[#A78BFA]" />
            Edit Metadata
          </button>

          <button
            type="button"
            onClick={() => setMoveCopy({ open: true, mode: "move" })}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] text-xs font-medium"
          >
            <FolderInput className="w-3.5 h-3.5" />
            Move
          </button>

          <button
            type="button"
            onClick={() => setMoveCopy({ open: true, mode: "copy" })}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] text-xs font-medium"
          >
            <Copy className="w-3.5 h-3.5" />
            Copy
          </button>

          <a
            href={`/api/files/${file.id}/download`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-medium"
          >
            <Download className="w-3.5 h-3.5" />
            Download
          </a>

          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            className="p-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[#EF4444]"
            title="Move to Trash"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Split: Preview + Metadata Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 min-w-0">
          <DocumentPreview file={file} />
        </div>

        <aside className="lg:col-span-4 space-y-4">
          {/* Academic Details Card */}
          <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-5 space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Academic Metadata
            </h2>

            <dl className="space-y-2.5 text-xs">
              {[
                ["Subject", file.subject],
                ["Lab Subject", file.labSubject],
                ["Semester", file.semester],
                ["Academic Year", file.academicYear],
                ["Practical #", file.practicalNumber],
                ["Assignment #", file.assignmentNumber],
                ["Experiment", file.experimentTitle],
                ["Language", file.programmingLanguage],
                ["College", file.college],
                ["Department", file.department],
              ]
                .filter(([, val]) => Boolean(val))
                .map(([label, val]) => (
                  <div
                    key={label}
                    className="flex items-start justify-between gap-3"
                  >
                    <dt className="text-[var(--text-secondary)] shrink-0">
                      {label}
                    </dt>
                    <dd className="text-[var(--text-main)] font-medium text-right">
                      {val}
                    </dd>
                  </div>
                ))}
            </dl>

            {file.description && (
              <div className="pt-3 border-t border-[var(--border-subtle)]">
                <p className="text-[11px] text-[var(--text-secondary)] mb-1">
                  Description
                </p>
                <p className="text-xs text-[var(--text-main)] leading-relaxed whitespace-pre-wrap">
                  {file.description}
                </p>
              </div>
            )}

            {file.tags && file.tags.length > 0 && (
              <div className="pt-3 border-t border-[var(--border-subtle)]">
                <p className="text-[11px] text-[var(--text-secondary)] mb-2 inline-flex items-center gap-1">
                  <TagIcon className="w-3 h-3" /> Tags
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {file.tags.map((t) => (
                    <span
                      key={t.id}
                      className="px-2 py-0.5 rounded-md bg-[#A78BFA]/15 text-[#A78BFA] text-[11px]"
                    >
                      #{t.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Version History Card */}
          {file.versions && file.versions.length > 0 && (
            <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-5 space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] inline-flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-[#A78BFA]" />
                Version History ({file.versions.length})
              </h2>
              <div className="space-y-2.5">
                {file.versions.map((v) => (
                  <div
                    key={v.id}
                    className="rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] px-3 py-2 text-xs"
                  >
                    <div className="flex items-center justify-between font-medium">
                      <span>Version v{v.version}</span>
                      <span className="text-[var(--text-secondary)]">
                        {formatBytes(v.sizeBytes)}
                      </span>
                    </div>
                    {v.note && (
                      <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                        {v.note}
                      </p>
                    )}
                    <p className="text-[10px] text-[var(--text-secondary)]/75 mt-0.5">
                      {formatDateTime(v.createdAt)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>

      <FileMetadataModal
        file={file}
        open={editOpen}
        onClose={() => setEditOpen(false)}
        onSaved={() => {
          fetchFile(false);
          triggerRefresh();
        }}
      />

      <MoveCopyModal
        open={moveCopy.open}
        mode={moveCopy.mode}
        title={
          moveCopy.mode === "move"
            ? `Move "${file.name}"`
            : `Copy "${file.name}"`
        }
        onClose={() => setMoveCopy({ open: false, mode: "move" })}
        onSubmit={handleMoveOrCopy}
      />

      <ConfirmDialog
        open={deleteOpen}
        destructive
        title={`Move "${file.name}" to Trash?`}
        description="You can restore this file from Trash later or permanently delete it."
        confirmLabel="Move to Trash"
        onConfirm={handleDelete}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
