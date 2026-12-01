"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  UploadCloud,
  X,
  FileCode2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Ban,
  CopyCheck,
} from "lucide-react";
import { useWorkspace } from "@/components/providers/workspace-context";
import { useToast } from "@/components/providers/toast-provider";
import {
  ACADEMIC_CATEGORIES,
  ACADEMIC_YEARS,
  ALL_ALLOWED_EXTENSIONS,
  PROGRAMMING_LANGUAGES,
  SEMESTERS,
  getMaxUploadSizeBytes,
  suggestCategoryFromExtension,
} from "@/lib/constants";
import { formatBytes } from "@/lib/format";
import type { FolderItem } from "@/types/academic";

interface QueuedFile {
  localId: string;
  file: File;
  name: string;
  extension: string;
  size: number;
  status: "pending" | "uploading" | "success" | "error" | "duplicate" | "cancelled";
  progress: number;
  error?: string;
  duplicateName?: string;
  category: string;
  subject: string;
  semester: string;
  academicYear: string;
  practicalNumber: string;
  assignmentNumber: string;
  experimentTitle: string;
  programmingLanguage: string;
  description: string;
  tags: string;
  folderId: string;
}

export function UploadModal() {
  const { user, uploadModalState, closeUpload, triggerRefresh } = useWorkspace();
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const xhrMapRef = useRef<Map<string, XMLHttpRequest>>(new Map());

  const [queue, setQueue] = useState<QueuedFile[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    if (!uploadModalState.open) return;
    fetch("/api/folders?includeAll=1")
      .then((r) => (r.ok ? r.json() : { folders: [] }))
      .then((d) => setFolders(d.folders || []))
      .catch(() => {});
  }, [uploadModalState.open]);

  if (!uploadModalState.open) return null;

  const maxBytes = getMaxUploadSizeBytes();

  function addFiles(fileList: FileList | File[]) {
    const incoming = Array.from(fileList);
    const items: QueuedFile[] = incoming.map((file) => {
      const dot = file.name.lastIndexOf(".");
      const ext = dot >= 0 ? file.name.slice(dot + 1).toLowerCase() : "";
      const validExt = (ALL_ALLOWED_EXTENSIONS as readonly string[]).includes(ext);
      const tooBig = file.size > maxBytes || file.size === 0;

      let status: QueuedFile["status"] = "pending";
      let error: string | undefined;
      if (!validExt) {
        status = "error";
        error = `Unsupported file type ".${ext || "unknown"}"`;
      } else if (file.size === 0) {
        status = "error";
        error = "Cannot upload an empty 0-byte file.";
      } else if (tooBig) {
        status = "error";
        error = `Exceeds ${formatBytes(maxBytes)} limit.`;
      }

      return {
        localId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        name: file.name,
        extension: ext,
        size: file.size,
        status,
        progress: 0,
        error,
        category:
          uploadModalState.category || suggestCategoryFromExtension(ext),
        subject: "",
        semester: user.semester || "Semester 3",
        academicYear: user.academicYear || "Second Year",
        practicalNumber: "",
        assignmentNumber: "",
        experimentTitle: "",
        programmingLanguage: "",
        description: "",
        tags: "",
        folderId: uploadModalState.folderId || "",
      };
    });

    setQueue((prev) => {
      const next = [...prev, ...items];
      if (!selectedId && items.length > 0) {
        setSelectedId(items[0].localId);
      }
      return next;
    });
  }

  function updateItem(localId: string, patch: Partial<QueuedFile>) {
    setQueue((prev) =>
      prev.map((q) => (q.localId === localId ? { ...q, ...patch } : q))
    );
  }

  function cancelUpload(localId: string) {
    const xhr = xhrMapRef.current.get(localId);
    if (xhr) {
      xhr.abort();
      xhrMapRef.current.delete(localId);
    }
    updateItem(localId, { status: "cancelled", progress: 0 });
  }

  function removeItem(localId: string) {
    const xhr = xhrMapRef.current.get(localId);
    if (xhr) {
      xhr.abort();
      xhrMapRef.current.delete(localId);
    }
    setQueue((prev) => prev.filter((q) => q.localId !== localId));
    if (selectedId === localId) setSelectedId(null);
  }

  function uploadSingle(item: QueuedFile, allowDuplicate = false) {
    return new Promise<boolean>((resolve) => {
      updateItem(item.localId, {
        status: "uploading",
        progress: 5,
        error: undefined,
      });

      const formData = new FormData();
      formData.append("file", item.file);
      formData.append("name", item.name);
      formData.append("category", item.category);
      if (item.folderId) formData.append("folderId", item.folderId);
      if (item.subject) formData.append("subject", item.subject);
      if (item.semester) formData.append("semester", item.semester);
      if (item.academicYear) formData.append("academicYear", item.academicYear);
      if (item.practicalNumber)
        formData.append("practicalNumber", item.practicalNumber);
      if (item.assignmentNumber)
        formData.append("assignmentNumber", item.assignmentNumber);
      if (item.experimentTitle)
        formData.append("experimentTitle", item.experimentTitle);
      if (item.programmingLanguage)
        formData.append("programmingLanguage", item.programmingLanguage);
      if (item.description) formData.append("description", item.description);
      if (item.tags) formData.append("tags", item.tags);
      if (allowDuplicate) formData.append("allowDuplicate", "true");

      const xhr = new XMLHttpRequest();
      xhrMapRef.current.set(item.localId, xhr);

      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable) {
          const pct = Math.min(95, Math.round((ev.loaded / ev.total) * 100));
          updateItem(item.localId, { progress: pct });
        }
      };

      xhr.onload = () => {
        xhrMapRef.current.delete(item.localId);
        let data: { error?: string; duplicate?: { name: string } } = {};
        try {
          data = JSON.parse(xhr.responseText);
        } catch {
          // ignore
        }

        if (xhr.status >= 200 && xhr.status < 300) {
          updateItem(item.localId, { status: "success", progress: 100 });
          resolve(true);
        } else if (xhr.status === 409 && data.duplicate) {
          updateItem(item.localId, {
            status: "duplicate",
            progress: 0,
            duplicateName: data.duplicate.name,
            error: data.error,
          });
          resolve(false);
        } else {
          updateItem(item.localId, {
            status: "error",
            progress: 0,
            error: data.error || `Upload failed (${xhr.status})`,
          });
          resolve(false);
        }
      };

      xhr.onerror = () => {
        xhrMapRef.current.delete(item.localId);
        updateItem(item.localId, {
          status: "error",
          progress: 0,
          error: "Network connection error.",
        });
        resolve(false);
      };

      xhr.onabort = () => {
        xhrMapRef.current.delete(item.localId);
        updateItem(item.localId, { status: "cancelled", progress: 0 });
        resolve(false);
      };

      xhr.open("POST", "/api/files/upload");
      xhr.send(formData);
    });
  }

  async function handleUploadAll() {
    const targets = queue.filter((q) => q.status === "pending");
    if (targets.length === 0) return;

    const results = await Promise.all(
      targets.map((item) => uploadSingle(item, false))
    );
    const succeeded = results.filter(Boolean).length;
    if (succeeded > 0) {
      toast({
        title: `Uploaded ${succeeded} file${succeeded > 1 ? "s" : ""}`,
        description: "Metadata persisted and private storage encrypted.",
        type: "success",
      });
      triggerRefresh();
    }
  }

  const activeItem =
    queue.find((q) => q.localId === selectedId) || queue[0] || null;
  const pendingCount = queue.filter((q) => q.status === "pending").length;
  const uploadingCount = queue.filter((q) => q.status === "uploading").length;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-6">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-5xl max-h-[92vh] rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-main)]">
              Upload Academic Resources
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Drag &amp; drop code, PDFs, notebooks, slides, images, or archives
              (max {formatBytes(maxBytes)} per file)
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setQueue([]);
              closeUpload();
            }}
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Dropzone & Queue */}
          <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-[var(--border-subtle)] p-5 space-y-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                if (e.dataTransfer.files?.length) {
                  addFiles(e.dataTransfer.files);
                }
              }}
              onClick={() => inputRef.current?.click()}
              className={`cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
                isDragging
                  ? "border-[#A78BFA] bg-[#A78BFA]/10"
                  : "border-[var(--border-subtle)] hover:border-[#A78BFA]/50 bg-[var(--bg-secondary)]/60"
              }`}
            >
              <UploadCloud className="w-8 h-8 text-[#A78BFA] mx-auto mb-2.5" />
              <p className="text-sm font-medium text-[var(--text-main)]">
                Drop files here or click to browse
              </p>
              <p className="text-[11px] text-[var(--text-secondary)] mt-1 leading-relaxed">
                .c, .cpp, .py, .java, .js, .html, .css, .sql, .asm, .ipynb,
                .pdf, .doc/x, .ppt/x, .txt, .png, .jpg, .zip, .rar
              </p>
              <input
                ref={inputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.length) addFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </div>

            {/* File Queue */}
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {queue.map((item) => (
                <div
                  key={item.localId}
                  onClick={() => setSelectedId(item.localId)}
                  className={`cursor-pointer rounded-xl border p-3 transition-colors ${
                    activeItem?.localId === item.localId
                      ? "border-[#A78BFA]/50 bg-[#A78BFA]/10"
                      : "border-[var(--border-subtle)] bg-[var(--bg-secondary)]/60 hover:bg-white/[0.04]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileCode2 className="w-4 h-4 text-[#A78BFA] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[var(--text-main)] truncate">
                          {item.name}
                        </p>
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          {formatBytes(item.size)} · .{item.extension || "?"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {item.status === "uploading" && (
                        <>
                          <Loader2 className="w-3.5 h-3.5 text-[#A78BFA] animate-spin" />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              cancelUpload(item.localId);
                            }}
                            title="Cancel upload"
                            className="p-1 rounded text-[var(--text-secondary)] hover:text-[#EF4444]"
                          >
                            <Ban className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      {item.status === "success" && (
                        <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />
                      )}
                      {(item.status === "error" || item.status === "duplicate") && (
                        <AlertCircle className="w-4 h-4 text-[#EF4444]" />
                      )}
                      {item.status !== "uploading" && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            removeItem(item.localId);
                          }}
                          className="p-1 rounded text-[var(--text-secondary)] hover:text-[var(--text-main)]"
                          aria-label="Remove from queue"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {item.status === "uploading" && (
                    <div className="mt-2 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-[#A78BFA] transition-all"
                        style={{ width: `${item.progress}%` }}
                      />
                    </div>
                  )}

                  {item.error && (
                    <div className="mt-1.5 text-[11px] text-[#EF4444] flex items-center justify-between gap-2">
                      <span className="truncate">{item.error}</span>
                      {item.status === "duplicate" && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            uploadSingle(item, true).then((ok) => {
                              if (ok) triggerRefresh();
                            });
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#A78BFA]/20 text-[#A78BFA] hover:bg-[#A78BFA]/30 shrink-0"
                        >
                          <CopyCheck className="w-3 h-3" />
                          Upload Anyway
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Right: Metadata Form */}
          <div className="lg:col-span-7 p-5">
            {activeItem ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[var(--text-main)]">
                    Academic Metadata
                  </h3>
                  <span className="text-[11px] text-[var(--text-secondary)] font-mono">
                    Editing: {activeItem.file.name}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs text-[var(--text-secondary)] mb-1">
                      File Name
                    </label>
                    <input
                      type="text"
                      value={activeItem.name}
                      onChange={(e) =>
                        updateItem(activeItem.localId, { name: e.target.value })
                      }
                      className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[var(--text-secondary)] mb-1">
                      Category
                    </label>
                    <select
                      value={activeItem.category}
                      onChange={(e) =>
                        updateItem(activeItem.localId, {
                          category: e.target.value,
                        })
                      }
                      className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-3 py-2 text-xs"
                    >
                      {ACADEMIC_CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-[var(--text-secondary)] mb-1">
                      Subject
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Data Structures"
                      value={activeItem.subject}
                      onChange={(e) =>
                        updateItem(activeItem.localId, {
                          subject: e.target.value,
                        })
                      }
                      className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-3 py-2 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-[var(--text-secondary)] mb-1">
                      Target Folder
                    </label>
                    <select
                      value={activeItem.folderId}
                      onChange={(e) =>
                        updateItem(activeItem.localId, {
                          folderId: e.target.value,
                        })
                      }
                      className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-3 py-2 text-xs"
                    >
                      <option value="">Root Library</option>
                      {folders.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-[var(--text-secondary)] mb-1">
                      Semester
                    </label>
                    <select
                      value={activeItem.semester}
                      onChange={(e) =>
                        updateItem(activeItem.localId, {
                          semester: e.target.value,
                        })
                      }
                      className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-3 py-2 text-xs"
                    >
                      <option value="">Not specified</option>
                      {SEMESTERS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-[var(--text-secondary)] mb-1">
                      Academic Year
                    </label>
                    <select
                      value={activeItem.academicYear}
                      onChange={(e) =>
                        updateItem(activeItem.localId, {
                          academicYear: e.target.value,
                        })
                      }
                      className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-3 py-2 text-xs"
                    >
                      <option value="">Not specified</option>
                      {ACADEMIC_YEARS.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-[var(--text-secondary)] mb-1">
                      Practical Number
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 3"
                      value={activeItem.practicalNumber}
                      onChange={(e) =>
                        updateItem(activeItem.localId, {
                          practicalNumber: e.target.value,
                        })
                      }
                      className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-3 py-2 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-[var(--text-secondary)] mb-1">
                      Assignment Number
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 2"
                      value={activeItem.assignmentNumber}
                      onChange={(e) =>
                        updateItem(activeItem.localId, {
                          assignmentNumber: e.target.value,
                        })
                      }
                      className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-3 py-2 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-[var(--text-secondary)] mb-1">
                      Experiment Title
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Binary Search Tree Implementation"
                      value={activeItem.experimentTitle}
                      onChange={(e) =>
                        updateItem(activeItem.localId, {
                          experimentTitle: e.target.value,
                        })
                      }
                      className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-3 py-2 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs text-[var(--text-secondary)] mb-1">
                      Programming Language
                    </label>
                    <select
                      value={activeItem.programmingLanguage}
                      onChange={(e) =>
                        updateItem(activeItem.localId, {
                          programmingLanguage: e.target.value,
                        })
                      }
                      className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-3 py-2 text-xs"
                    >
                      <option value="">Auto-detect from file</option>
                      {PROGRAMMING_LANGUAGES.map((lang) => (
                        <option key={lang} value={lang}>
                          {lang}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[var(--text-secondary)] mb-1">
                    Tags (comma-separated)
                  </label>
                  <input
                    type="text"
                    placeholder="trees, lab-exam, semester-3"
                    value={activeItem.tags}
                    onChange={(e) =>
                      updateItem(activeItem.localId, { tags: e.target.value })
                    }
                    className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-3 py-2 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[var(--text-secondary)] mb-1">
                    Description / Notes
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Key formulas, submission status, or viva notes..."
                    value={activeItem.description}
                    onChange={(e) =>
                      updateItem(activeItem.localId, {
                        description: e.target.value,
                      })
                    }
                    className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-3 py-2 text-xs"
                  />
                </div>
              </div>
            ) : (
              <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center px-6">
                <p className="text-sm font-medium text-[var(--text-main)]">
                  Select files on the left to configure metadata
                </p>
                <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-sm">
                  You can upload multiple files simultaneously, set subject and
                  practical numbers, or edit metadata anytime later.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50">
          <span className="text-xs text-[var(--text-secondary)]">
            {queue.length} queued · {pendingCount} ready to upload
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setQueue([]);
                closeUpload();
              }}
              className="px-4 py-2 rounded-lg text-xs font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-main)]"
            >
              Close
            </button>
            <button
              type="button"
              disabled={pendingCount === 0 || uploadingCount > 0}
              onClick={handleUploadAll}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#E5C158] to-[#d4af37] hover:opacity-95 text-[#060A09] disabled:opacity-50 transition-all"
            >
              {uploadingCount > 0
                ? "Uploading..."
                : `Upload ${pendingCount || ""} File${pendingCount === 1 ? "" : "s"}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
