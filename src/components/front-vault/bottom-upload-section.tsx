"use client";

import React, { useRef, useState } from "react";
import {
  UploadCloud,
  Code2,
  FolderPlus,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Ban,
  CopyCheck,
  Save,
  FileCode2,
} from "lucide-react";
import { useWorkspace } from "@/components/providers/workspace-context";
import { useToast } from "@/components/providers/toast-provider";
import {
  ACADEMIC_CATEGORIES,
  ALL_ALLOWED_EXTENSIONS,
  EXTENSION_TO_LANGUAGE,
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
  folderId: string;
  category: string;
  subject: string;
  semester: string;
  practicalNumber: string;
  assignmentNumber: string;
  programmingLanguage: string;
  description: string;
  tags: string;
}

const LANG_TO_EXT: Record<string, string> = {
  Python: "py",
  C: "c",
  "C++": "cpp",
  Java: "java",
  JavaScript: "js",
  HTML: "html",
  CSS: "css",
  SQL: "sql",
  Assembly: "asm",
  "Jupyter Notebook": "ipynb",
};

function detectLanguageFromSnippet(code: string, title: string): string {
  const dot = title.lastIndexOf(".");
  if (dot >= 0) {
    const ext = title.slice(dot + 1).toLowerCase();
    if (EXTENSION_TO_LANGUAGE[ext]) return EXTENSION_TO_LANGUAGE[ext];
  }
  if (/^\s*#include\s*<iostream>/m.test(code) || /\bstd::/m.test(code)) return "C++";
  if (/^\s*#include\s*<stdio\.h>/m.test(code) || /\bprintf\s*\(/m.test(code)) return "C";
  if (/\bpublic\s+class\s+\w+/m.test(code) || /System\.out\.print/m.test(code)) return "Java";
  if (/^\s*def\s+\w+\s*\(|^\s*import\s+\w+/m.test(code)) return "Python";
  if (/^\s*(SELECT|INSERT|UPDATE|CREATE TABLE)\b/im.test(code)) return "SQL";
  if (/<!DOCTYPE html|<html\b/i.test(code)) return "HTML";
  if (/\b(const|let|function)\s+\w+|console\.log/m.test(code)) return "JavaScript";
  return "Python";
}

export function BottomUploadSection({
  activeTab,
  onTabChange,
  defaultFolderId,
  folders,
  onUploadComplete,
}: {
  activeTab: "upload" | "paste";
  onTabChange: (tab: "upload" | "paste") => void;
  defaultFolderId: string | null;
  folders: FolderItem[];
  onUploadComplete: (targetFolderId: string | null, newFileId?: string) => void;
}) {
  const { user, openCreateFolder, triggerRefresh } = useWorkspace();
  const { toast } = useToast();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const xhrMapRef = useRef<Map<string, XMLHttpRequest>>(new Map());

  const [queue, setQueue] = useState<QueuedFile[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [codeTitle, setCodeTitle] = useState("main.cpp");
  const [codeLanguage, setCodeLanguage] = useState("C++");
  const [codeFolderOverride, setCodeFolderOverride] = useState<string | null>(null);
  const [codeSubject, setCodeSubject] = useState("");
  const [codeDescription, setCodeDescription] = useState("");
  const [codeContent, setCodeContent] = useState("");
  const [savingCode, setSavingCode] = useState(false);

  const effectiveCodeFolderId =
    codeFolderOverride !== null ? codeFolderOverride : defaultFolderId || "";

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
        error = `Unsupported type ".${ext || "unknown"}"`;
      } else if (file.size === 0) {
        status = "error";
        error = "File is empty (0 bytes).";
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
        folderId: defaultFolderId || "",
        category: suggestCategoryFromExtension(ext),
        subject: "",
        semester: user.semester || "Semester 3",
        practicalNumber: "",
        assignmentNumber: "",
        programmingLanguage: EXTENSION_TO_LANGUAGE[ext] || "",
        description: "",
        tags: "",
      };
    });

    setQueue((prev) => {
      const next = [...prev, ...items];
      if (!selectedId && items.length > 0) setSelectedId(items[0].localId);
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
    return new Promise<{ ok: boolean; fileId?: string; folderId: string | null }>(
      (resolve) => {
        updateItem(item.localId, {
          status: "uploading",
          progress: 6,
          error: undefined,
        });

        const formData = new FormData();
        formData.append("file", item.file);
        formData.append("name", item.name);
        formData.append("category", item.category);
        if (item.folderId) formData.append("folderId", item.folderId);
        if (item.subject) formData.append("subject", item.subject);
        if (item.semester) formData.append("semester", item.semester);
        if (item.practicalNumber)
          formData.append("practicalNumber", item.practicalNumber);
        if (item.assignmentNumber)
          formData.append("assignmentNumber", item.assignmentNumber);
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
          let data: {
            error?: string;
            duplicate?: { name: string };
            file?: { id: string };
          } = {};
          try {
            data = JSON.parse(xhr.responseText);
          } catch {
            // ignore
          }

          if (xhr.status >= 200 && xhr.status < 300) {
            updateItem(item.localId, { status: "success", progress: 100 });
            resolve({
              ok: true,
              fileId: data.file?.id,
              folderId: item.folderId || null,
            });
          } else if (xhr.status === 409 && data.duplicate) {
            updateItem(item.localId, {
              status: "duplicate",
              progress: 0,
              error: data.error,
            });
            resolve({ ok: false, folderId: item.folderId || null });
          } else {
            updateItem(item.localId, {
              status: "error",
              progress: 0,
              error: data.error || `Upload failed (${xhr.status})`,
            });
            resolve({ ok: false, folderId: item.folderId || null });
          }
        };

        xhr.onerror = () => {
          xhrMapRef.current.delete(item.localId);
          updateItem(item.localId, {
            status: "error",
            progress: 0,
            error: "Network connection error.",
          });
          resolve({ ok: false, folderId: item.folderId || null });
        };

        xhr.onabort = () => {
          xhrMapRef.current.delete(item.localId);
          updateItem(item.localId, { status: "cancelled", progress: 0 });
          resolve({ ok: false, folderId: item.folderId || null });
        };

        xhr.open("POST", "/api/files/upload");
        xhr.send(formData);
      }
    );
  }

  async function handleUploadAll() {
    const targets = queue.filter((q) => q.status === "pending");
    if (targets.length === 0) return;

    const results = await Promise.all(targets.map((item) => uploadSingle(item, false)));
    const successes = results.filter((r) => r.ok);
    if (successes.length > 0) {
      toast({
        title: `Uploaded ${successes.length} file${successes.length > 1 ? "s" : ""}`,
        type: "success",
      });
      const last = successes[successes.length - 1];
      triggerRefresh();
      onUploadComplete(last.folderId, last.fileId);
    }
  }

  async function handleSavePastedCode(e: React.FormEvent) {
    e.preventDefault();
    if (!codeContent.trim()) {
      toast({ title: "Please paste or write code first", type: "error" });
      return;
    }

    let finalName = codeTitle.trim() || "snippet";
    const ext = LANG_TO_EXT[codeLanguage] || "txt";
    if (!finalName.includes(".")) {
      finalName = `${finalName}.${ext}`;
    }

    setSavingCode(true);
    try {
      const res = await fetch("/api/files/create-text", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: finalName,
          content: codeContent,
          folderId: effectiveCodeFolderId || null,
          category: "PROGRAMMING_CODES",
          subject: codeSubject || undefined,
          programmingLanguage: codeLanguage,
          description: codeDescription || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Save failed", description: data.error, type: "error" });
        return;
      }

      toast({
        title: "Code saved",
        description: `"${data.file?.name}" added to folder.`,
        type: "success",
      });
      setCodeContent("");
      setCodeDescription("");
      triggerRefresh();
      onUploadComplete(effectiveCodeFolderId || null, data.file?.id);
    } finally {
      setSavingCode(false);
    }
  }

  const activeItem =
    queue.find((q) => q.localId === selectedId) || queue[0] || null;
  const pendingCount = queue.filter((q) => q.status === "pending").length;
  const uploadingCount = queue.filter((q) => q.status === "uploading").length;

  return (
    <section
      id="upload-vault"
      className="rounded-2xl bg-[#111622] border border-[#263042] p-5 sm:p-7 space-y-5"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-xl font-semibold text-[#F8FAFC]">
            Add Files or Code
          </h2>
          <p className="text-xs sm:text-sm text-[#94A3B8] mt-0.5">
            Upload practicals, assignments, documents, or paste source code into
            any folder.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-[#0B0F17] border border-[#263042] p-1 shrink-0">
          <button
            type="button"
            onClick={() => onTabChange("upload")}
            className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              activeTab === "upload"
                ? "bg-[#2563EB] text-white"
                : "text-[#94A3B8] hover:text-[#F8FAFC]"
            }`}
          >
            <UploadCloud className="w-3.5 h-3.5" />
            Upload Files
          </button>
          <button
            type="button"
            onClick={() => onTabChange("paste")}
            className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              activeTab === "paste"
                ? "bg-[#2563EB] text-white"
                : "text-[#94A3B8] hover:text-[#F8FAFC]"
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            Paste Code
          </button>
        </div>
      </div>

      {activeTab === "upload" ? (
        <div className="space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer rounded-xl border-2 border-dashed px-6 py-9 text-center transition-colors ${
              isDragging
                ? "border-[#3B82F6] bg-[#1E293B]/60"
                : "border-[#334155] hover:border-[#3B82F6]/60 bg-[#0B0F17]/60"
            }`}
          >
            <UploadCloud className="w-9 h-9 text-[#3B82F6] mx-auto mb-2.5" />
            <p className="text-sm font-medium text-[#F8FAFC]">
              Drag &amp; drop files here, or click to browse
            </p>
            <p className="text-xs text-[#94A3B8] mt-1">
              .c, .cpp, .py, .java, .js, .html, .css, .sql, .asm, .ipynb, .pdf,
              .doc/x, .ppt/x, .txt, .png, .jpg, .zip, .rar (max{" "}
              {formatBytes(maxBytes)})
            </p>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) addFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </div>

          {queue.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 rounded-xl bg-[#0B0F17] border border-[#263042] p-4">
              <div className="lg:col-span-5 space-y-2">
                <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                  <span>Queued ({queue.length})</span>
                  <button
                    type="button"
                    onClick={() => {
                      setQueue([]);
                      setSelectedId(null);
                    }}
                    className="hover:text-[#F8FAFC]"
                  >
                    Clear
                  </button>
                </div>

                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {queue.map((item) => (
                    <div
                      key={item.localId}
                      onClick={() => setSelectedId(item.localId)}
                      className={`cursor-pointer rounded-lg border p-2.5 ${
                        activeItem?.localId === item.localId
                          ? "border-[#3B82F6] bg-[#131A26]"
                          : "border-[#263042] bg-[#111622]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <FileCode2 className="w-4 h-4 text-[#3B82F6] shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-[#F8FAFC] truncate">
                              {item.name}
                            </p>
                            <p className="text-[11px] text-[#94A3B8]">
                              {formatBytes(item.size)}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {item.status === "uploading" && (
                            <>
                              <Loader2 className="w-3.5 h-3.5 text-[#3B82F6] animate-spin" />
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  cancelUpload(item.localId);
                                }}
                                className="p-1 text-[#94A3B8] hover:text-[#EF4444]"
                              >
                                <Ban className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          {item.status === "success" && (
                            <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />
                          )}
                          {(item.status === "error" ||
                            item.status === "duplicate") && (
                            <AlertCircle className="w-4 h-4 text-[#EF4444]" />
                          )}
                          {item.status !== "uploading" && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                removeItem(item.localId);
                              }}
                              className="p-1 text-[#94A3B8] hover:text-[#F8FAFC]"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      {item.status === "uploading" && (
                        <div className="mt-2 h-1.5 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full bg-[#3B82F6]"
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
                                uploadSingle(item, true).then((r) => {
                                  if (r.ok) {
                                    triggerRefresh();
                                    onUploadComplete(r.folderId, r.fileId);
                                  }
                                });
                              }}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#2563EB]/20 text-[#60A5FA] shrink-0"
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

              <div className="lg:col-span-7 space-y-3">
                {activeItem && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-[#94A3B8] mb-1">
                          File Name
                        </label>
                        <input
                          type="text"
                          value={activeItem.name}
                          onChange={(e) =>
                            updateItem(activeItem.localId, {
                              name: e.target.value,
                            })
                          }
                          className="w-full rounded-lg bg-[#111622] border border-[#263042] focus:border-[#3B82F6] focus:outline-none px-3 py-2 text-xs text-[#F8FAFC]"
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-xs text-[#94A3B8]">
                            Destination Folder
                          </label>
                          <button
                            type="button"
                            onClick={() => openCreateFolder(defaultFolderId)}
                            className="inline-flex items-center gap-1 text-[11px] text-[#3B82F6] hover:underline"
                          >
                            <FolderPlus className="w-3 h-3" />
                            New Folder
                          </button>
                        </div>
                        <select
                          value={activeItem.folderId}
                          onChange={(e) =>
                            updateItem(activeItem.localId, {
                              folderId: e.target.value,
                            })
                          }
                          className="w-full rounded-lg bg-[#111622] border border-[#263042] focus:border-[#3B82F6] focus:outline-none px-3 py-2 text-xs text-[#F8FAFC]"
                        >
                          <option value="">Root</option>
                          {folders.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs text-[#94A3B8] mb-1">
                          Subject
                        </label>
                        <input
                          type="text"
                          value={activeItem.subject}
                          onChange={(e) =>
                            updateItem(activeItem.localId, {
                              subject: e.target.value,
                            })
                          }
                          placeholder="e.g. Computer Graphics"
                          className="w-full rounded-lg bg-[#111622] border border-[#263042] focus:border-[#3B82F6] focus:outline-none px-3 py-2 text-xs text-[#F8FAFC]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-[#94A3B8] mb-1">
                          Language
                        </label>
                        <select
                          value={activeItem.programmingLanguage}
                          onChange={(e) =>
                            updateItem(activeItem.localId, {
                              programmingLanguage: e.target.value,
                            })
                          }
                          className="w-full rounded-lg bg-[#111622] border border-[#263042] focus:border-[#3B82F6] focus:outline-none px-3 py-2 text-xs text-[#F8FAFC]"
                        >
                          <option value="">Auto-detect</option>
                          {PROGRAMMING_LANGUAGES.map((lang) => (
                            <option key={lang} value={lang}>
                              {lang}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs text-[#94A3B8] mb-1">
                          Semester
                        </label>
                        <select
                          value={activeItem.semester}
                          onChange={(e) =>
                            updateItem(activeItem.localId, {
                              semester: e.target.value,
                            })
                          }
                          className="w-full rounded-lg bg-[#111622] border border-[#263042] focus:border-[#3B82F6] focus:outline-none px-3 py-2 text-xs text-[#F8FAFC]"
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
                        <label className="block text-xs text-[#94A3B8] mb-1">
                          Category
                        </label>
                        <select
                          value={activeItem.category}
                          onChange={(e) =>
                            updateItem(activeItem.localId, {
                              category: e.target.value,
                            })
                          }
                          className="w-full rounded-lg bg-[#111622] border border-[#263042] focus:border-[#3B82F6] focus:outline-none px-3 py-2 text-xs text-[#F8FAFC]"
                        >
                          {ACADEMIC_CATEGORIES.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        disabled={pendingCount === 0 || uploadingCount > 0}
                        onClick={handleUploadAll}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium disabled:opacity-50"
                      >
                        <UploadCloud className="w-4 h-4" />
                        {uploadingCount > 0
                          ? "Uploading..."
                          : `Upload ${pendingCount} File${pendingCount === 1 ? "" : "s"}`}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        <form
          onSubmit={handleSavePastedCode}
          className="space-y-3.5 rounded-xl bg-[#0B0F17] border border-[#263042] p-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">
                Code Title / File Name
              </label>
              <input
                type="text"
                required
                value={codeTitle}
                onChange={(e) => {
                  const val = e.target.value;
                  setCodeTitle(val);
                  setCodeLanguage(detectLanguageFromSnippet(codeContent, val));
                }}
                placeholder="main.cpp"
                className="w-full rounded-lg bg-[#111622] border border-[#263042] focus:border-[#3B82F6] focus:outline-none px-3 py-2 text-xs font-mono text-[#F8FAFC]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">
                Language
              </label>
              <select
                value={codeLanguage}
                onChange={(e) => setCodeLanguage(e.target.value)}
                className="w-full rounded-lg bg-[#111622] border border-[#263042] focus:border-[#3B82F6] focus:outline-none px-3 py-2 text-xs text-[#F8FAFC]"
              >
                {PROGRAMMING_LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs text-[#94A3B8]">
                  Destination Folder
                </label>
                <button
                  type="button"
                  onClick={() => openCreateFolder(defaultFolderId)}
                  className="inline-flex items-center gap-1 text-[11px] text-[#3B82F6] hover:underline"
                >
                  <FolderPlus className="w-3 h-3" />
                  New
                </button>
              </div>
              <select
                value={effectiveCodeFolderId}
                onChange={(e) => setCodeFolderOverride(e.target.value)}
                className="w-full rounded-lg bg-[#111622] border border-[#263042] focus:border-[#3B82F6] focus:outline-none px-3 py-2 text-xs text-[#F8FAFC]"
              >
                <option value="">Root</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">
                Subject / Author
              </label>
              <input
                type="text"
                value={codeSubject}
                onChange={(e) => setCodeSubject(e.target.value)}
                placeholder="Cg Lab"
                className="w-full rounded-lg bg-[#111622] border border-[#263042] focus:border-[#3B82F6] focus:outline-none px-3 py-2 text-xs text-[#F8FAFC]"
              />
            </div>
          </div>

          <textarea
            required
            rows={10}
            value={codeContent}
            onChange={(e) => {
              const val = e.target.value;
              setCodeContent(val);
              if (!codeTitle.includes(".")) {
                setCodeLanguage(detectLanguageFromSnippet(val, codeTitle));
              }
            }}
            placeholder="// Paste your code here..."
            className="w-full rounded-xl bg-[#0D1117] border border-[#263042] focus:border-[#3B82F6] focus:outline-none p-3.5 text-xs sm:text-[13px] font-mono leading-relaxed text-[#F8FAFC]"
          />

          <div className="flex items-center justify-between gap-3">
            <input
              type="text"
              value={codeDescription}
              onChange={(e) => setCodeDescription(e.target.value)}
              placeholder="Optional description..."
              className="flex-1 rounded-lg bg-[#111622] border border-[#263042] focus:border-[#3B82F6] focus:outline-none px-3 py-2 text-xs text-[#F8FAFC]"
            />
            <button
              type="submit"
              disabled={savingCode}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium disabled:opacity-50 shrink-0"
            >
              <Save className="w-3.5 h-3.5" />
              {savingCode ? "Saving..." : "Save Code"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
