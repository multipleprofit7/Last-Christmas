"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  LayoutGrid,
  List,
  Folder,
  Star,
  Download,
  Trash2,
  Edit3,
  FolderInput,
  Copy,
  Upload,
  FolderPlus,
  ChevronRight,
  SlidersHorizontal,
  ArrowUpDown,
  CheckSquare,
  Square,
  Eye,
  X,
} from "lucide-react";
import { useWorkspace } from "@/components/providers/workspace-context";
import { useToast } from "@/components/providers/toast-provider";
import { FileIcon } from "@/components/explorer/file-icon";
import { FileMetadataModal } from "@/components/explorer/file-metadata-modal";
import { MoveCopyModal } from "@/components/explorer/move-copy-modal";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ExplorerSkeleton } from "@/components/ui/skeleton";
import { ACADEMIC_CATEGORIES } from "@/lib/constants";
import { formatBytes, formatDate, getCategoryMeta } from "@/lib/format";
import type { FileItem, FolderItem } from "@/types/academic";

interface ExplorerProps {
  title: string;
  subtitle: string;
  category?: string;
  folderId?: string | null;
  favoritesOnly?: boolean;
  recentOnly?: boolean;
  showFolders?: boolean;
  breadcrumbs?: Array<{ id: string; name: string }>;
}

export function FileExplorer({
  title,
  subtitle,
  category,
  folderId,
  favoritesOnly = false,
  recentOnly = false,
  showFolders = true,
  breadcrumbs = [],
}: ExplorerProps) {
  const router = useRouter();
  const { user, refreshTick, triggerRefresh, openUpload, openCreateFolder } =
    useWorkspace();
  const { toast } = useToast();

  const [viewMode, setViewMode] = useState<"grid" | "list">(
    user.defaultView === "list" ? "list" : "grid"
  );
  const [loading, setLoading] = useState(true);
  const [files, setFiles] = useState<FileItem[]>([]);
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    totalPages: 1,
  });
  const [filterOptions, setFilterOptions] = useState<{
    subjects: string[];
    semesters: string[];
    extensions: string[];
    languages: string[];
  }>({ subjects: [], semesters: [], extensions: [], languages: [] });

  // Filter & Sort state
  const [showFilters, setShowFilters] = useState(false);
  const [sort, setSort] = useState("createdAt");
  const [order, setOrder] = useState<"asc" | "desc">("desc");
  const [filterCategory, setFilterCategory] = useState(category || "ALL");
  const [filterSubject, setFilterSubject] = useState("ALL");
  const [filterSemester, setFilterSemester] = useState("ALL");
  const [filterExtension, setFilterExtension] = useState("ALL");
  const [filterLanguage, setFilterLanguage] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [searchQ, setSearchQ] = useState("");
  const [page, setPage] = useState(1);

  // Selection & Modals
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editingFile, setEditingFile] = useState<FileItem | null>(null);
  const [moveCopyState, setMoveCopyState] = useState<{
    open: boolean;
    mode: "move" | "copy";
    fileIds: string[];
  }>({ open: false, mode: "move", fileIds: [] });
  const [confirmDelete, setConfirmDelete] = useState<{
    open: boolean;
    type: "file" | "folder" | "bulk";
    id?: string;
    name?: string;
  }>({ open: false, type: "file" });
  const [renamingFolder, setRenamingFolder] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (favoritesOnly) {
        const res = await fetch("/api/favorites");
        if (res.ok) {
          const data = await res.json();
          setFiles(data.files || []);
          setFolders(data.folders || []);
          setPagination({
            total: (data.files || []).length,
            page: 1,
            totalPages: 1,
          });
        }
        return;
      }

      if (folderId) {
        const res = await fetch(`/api/folders/${folderId}`);
        if (res.ok) {
          const data = await res.json();
          let list: FileItem[] = data.files || [];
          if (searchQ.trim()) {
            const q = searchQ.toLowerCase();
            list = list.filter(
              (f) =>
                f.name.toLowerCase().includes(q) ||
                (f.subject || "").toLowerCase().includes(q)
            );
          }
          setFiles(list);
          setFolders(data.children || []);
          setPagination({ total: list.length, page: 1, totalPages: 1 });
        }
        return;
      }

      const params = new URLSearchParams();
      params.set("sort", sort);
      params.set("order", order);
      params.set("page", String(page));
      params.set("limit", "24");
      if (recentOnly) params.set("recentOnly", "1");
      if (filterCategory && filterCategory !== "ALL")
        params.set("category", filterCategory);
      if (filterSubject !== "ALL") params.set("subject", filterSubject);
      if (filterSemester !== "ALL") params.set("semester", filterSemester);
      if (filterExtension !== "ALL") params.set("extension", filterExtension);
      if (filterLanguage !== "ALL")
        params.set("programmingLanguage", filterLanguage);
      if (dateFrom) params.set("dateFrom", dateFrom);
      if (dateTo) params.set("dateTo", dateTo);
      if (searchQ.trim()) params.set("q", searchQ.trim());

      const requests: Promise<Response>[] = [
        fetch(`/api/files?${params.toString()}`),
      ];
      if (showFolders && !recentOnly && page === 1 && !searchQ.trim()) {
        const fParams = new URLSearchParams({
          parentId: "root",
          sort: sort === "name" ? "name" : "createdAt",
          order,
        });
        if (filterCategory && filterCategory !== "ALL" && filterCategory !== "NOTES_AND_DOCS") {
          fParams.set("category", filterCategory);
        }
        requests.push(fetch(`/api/folders?${fParams.toString()}`));
      }

      const [fileRes, folderRes] = await Promise.all(requests);
      if (fileRes.ok) {
        const fData = await fileRes.json();
        setFiles(fData.files || []);
        setPagination(
          fData.pagination || { total: 0, page: 1, totalPages: 1 }
        );
        if (fData.filterOptions) setFilterOptions(fData.filterOptions);
      }
      if (folderRes && folderRes.ok) {
        const dData = await folderRes.json();
        setFolders(dData.folders || []);
      } else {
        setFolders([]);
      }
    } finally {
      setLoading(false);
    }
  }, [
    favoritesOnly,
    folderId,
    sort,
    order,
    page,
    recentOnly,
    filterCategory,
    filterSubject,
    filterSemester,
    filterExtension,
    filterLanguage,
    dateFrom,
    dateTo,
    searchQ,
    showFolders,
  ]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(id);
  }, [loadData, refreshTick]);

  function toggleSelect(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function toggleSelectAll() {
    if (selectedIds.length === files.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(files.map((f) => f.id));
    }
  }

  async function toggleFavorite(payload: { fileId?: string; folderId?: string }) {
    const res = await fetch("/api/favorites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      loadData();
    }
  }

  async function handleConfirmDelete() {
    if (confirmDelete.type === "file" && confirmDelete.id) {
      const res = await fetch(`/api/files/${confirmDelete.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        toast({ title: "Moved file to Trash", type: "info" });
        triggerRefresh();
      }
    } else if (confirmDelete.type === "folder" && confirmDelete.id) {
      const res = await fetch(`/api/folders/${confirmDelete.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        toast({ title: "Moved folder and contents to Trash", type: "info" });
        triggerRefresh();
      }
    } else if (confirmDelete.type === "bulk" && selectedIds.length > 0) {
      const res = await fetch("/api/files/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", fileIds: selectedIds }),
      });
      if (res.ok) {
        toast({
          title: `Moved ${selectedIds.length} file(s) to Trash`,
          type: "info",
        });
        setSelectedIds([]);
        triggerRefresh();
      }
    }
    setConfirmDelete({ open: false, type: "file" });
  }

  async function handleBulkDownload() {
    if (selectedIds.length === 0) return;
    const res = await fetch("/api/files/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "download", fileIds: selectedIds }),
    });
    if (!res.ok) {
      toast({ title: "Bulk download failed", type: "error" });
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "last-christmas-bundle.zip";
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: "Downloaded ZIP bundle", type: "success" });
  }

  async function handleMoveOrCopy(targetFolderId: string | null) {
    if (moveCopyState.mode === "move") {
      const res = await fetch("/api/files/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "move",
          fileIds: moveCopyState.fileIds,
          targetFolderId,
        }),
      });
      if (res.ok) {
        toast({ title: "Moved file(s)", type: "success" });
        setSelectedIds([]);
        triggerRefresh();
      }
    } else if (moveCopyState.fileIds[0]) {
      const res = await fetch(`/api/files/${moveCopyState.fileIds[0]}/copy`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ folderId: targetFolderId }),
      });
      if (res.ok) {
        toast({ title: "Copied file", type: "success" });
        triggerRefresh();
      }
    }
  }

  async function handleRenameFolder(e: React.FormEvent) {
    e.preventDefault();
    if (!renamingFolder) return;
    const res = await fetch(`/api/folders/${renamingFolder.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: renamingFolder.name }),
    });
    if (res.ok) {
      toast({ title: "Folder renamed", type: "success" });
      setRenamingFolder(null);
      triggerRefresh();
    }
  }

  return (
    <div className="space-y-5">
      {/* Breadcrumbs */}
      {breadcrumbs.length > 0 && (
        <nav className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] flex-wrap">
          <Link
            href="/dashboard/files"
            className="hover:text-[var(--text-main)] transition-colors"
          >
            All Files
          </Link>
          {breadcrumbs.map((crumb) => (
            <React.Fragment key={crumb.id}>
              <ChevronRight className="w-3.5 h-3.5 opacity-60" />
              <Link
                href={`/dashboard/folders/${crumb.id}`}
                className="hover:text-[var(--text-main)] text-[var(--text-main)] font-medium transition-colors"
              >
                {crumb.name}
              </Link>
            </React.Fragment>
          ))}
        </nav>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-main)]">
            {title}
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            {subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {showFolders && (
            <button
              type="button"
              onClick={() =>
                openCreateFolder(
                  folderId || null,
                  category && category !== "ALL" && category !== "NOTES_AND_DOCS"
                    ? category
                    : undefined
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] border border-[var(--border-subtle)] text-xs font-medium"
            >
              <FolderPlus className="w-3.5 h-3.5 text-[#A78BFA]" />
              New Folder
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              openUpload(
                folderId || null,
                category && category !== "ALL" && category !== "NOTES_AND_DOCS"
                  ? category
                  : undefined
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-medium"
          >
            <Upload className="w-3.5 h-3.5" />
            Upload Here
          </button>
        </div>
      </div>

      {/* Toolbar: Search, Sort, Filter, View Mode */}
      <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 flex-1 min-w-[200px]">
            <input
              type="text"
              value={searchQ}
              onChange={(e) => {
                setSearchQ(e.target.value);
                setPage(1);
              }}
              placeholder="Filter current view by name, subject, or tag..."
              className="w-full max-w-xs rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-3 py-1.5 text-xs"
            />
            {!favoritesOnly && !folderId && (
              <button
                type="button"
                onClick={() => setShowFilters((s) => !s)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                  showFilters
                    ? "border-[#A78BFA]/45 bg-[#A78BFA]/15 text-[#A78BFA]"
                    : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-main)]"
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Filters
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] px-2 py-1">
              <ArrowUpDown className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="bg-transparent text-xs focus:outline-none pr-1"
                aria-label="Sort files by"
              >
                <option value="createdAt">Date Uploaded</option>
                <option value="updatedAt">Date Modified</option>
                <option value="name">Name</option>
                <option value="sizeBytes">File Size</option>
                <option value="extension">File Type</option>
              </select>
              <button
                type="button"
                onClick={() => setOrder((o) => (o === "asc" ? "desc" : "asc"))}
                className="text-[11px] font-mono text-[#A78BFA] px-1"
                title="Toggle sort direction"
              >
                {order.toUpperCase()}
              </button>
            </div>

            <div className="inline-flex rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`p-1.5 rounded-md ${
                  viewMode === "grid"
                    ? "bg-[#A78BFA]/20 text-[#A78BFA]"
                    : "text-[var(--text-secondary)]"
                }`}
                aria-label="Grid view"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`p-1.5 rounded-md ${
                  viewMode === "list"
                    ? "bg-[#A78BFA]/20 text-[#A78BFA]"
                    : "text-[var(--text-secondary)]"
                }`}
                aria-label="List view"
              >
                <List className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Advanced Filter Bar */}
        {showFilters && !favoritesOnly && !folderId && (
          <div className="pt-3 border-t border-[var(--border-subtle)] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {!category && (
              <select
                value={filterCategory}
                onChange={(e) => {
                  setFilterCategory(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs"
              >
                <option value="ALL">All Categories</option>
                {ACADEMIC_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            )}

            <select
              value={filterSubject}
              onChange={(e) => {
                setFilterSubject(e.target.value);
                setPage(1);
              }}
              className="rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs"
            >
              <option value="ALL">All Subjects</option>
              {filterOptions.subjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              value={filterSemester}
              onChange={(e) => {
                setFilterSemester(e.target.value);
                setPage(1);
              }}
              className="rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs"
            >
              <option value="ALL">All Semesters</option>
              {filterOptions.semesters.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              value={filterExtension}
              onChange={(e) => {
                setFilterExtension(e.target.value);
                setPage(1);
              }}
              className="rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs"
            >
              <option value="ALL">All Extensions</option>
              {filterOptions.extensions.map((ext) => (
                <option key={ext} value={ext}>
                  .{ext}
                </option>
              ))}
            </select>

            <select
              value={filterLanguage}
              onChange={(e) => {
                setFilterLanguage(e.target.value);
                setPage(1);
              }}
              className="rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs"
            >
              <option value="ALL">All Languages</option>
              {filterOptions.languages.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                title="From date"
                className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] px-2 py-1.5 text-[11px]"
              />
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                title="To date"
                className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] px-2 py-1.5 text-[11px]"
              />
            </div>
          </div>
        )}
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="rounded-xl bg-[#A78BFA]/15 border border-[#A78BFA]/35 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs font-medium">
            <span>{selectedIds.length} file(s) selected</span>
            <button
              type="button"
              onClick={toggleSelectAll}
              className="text-[#A78BFA] hover:underline"
            >
              {selectedIds.length === files.length ? "Clear all" : "Select all"}
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleBulkDownload}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-subtle)] text-xs hover:border-[#A78BFA]/40"
            >
              <Download className="w-3.5 h-3.5" />
              Download ZIP
            </button>
            <button
              type="button"
              onClick={() =>
                setMoveCopyState({
                  open: true,
                  mode: "move",
                  fileIds: selectedIds,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-subtle)] text-xs hover:border-[#A78BFA]/40"
            >
              <FolderInput className="w-3.5 h-3.5" />
              Move
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete({ open: true, type: "bulk" })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/35 text-xs text-[#EF4444]"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Move to Trash
            </button>
          </div>
        </div>
      )}

      {/* Loading */}
      {loading && <ExplorerSkeleton />}

      {/* Folders Section */}
      {!loading && folders.length > 0 && (
        <div className="space-y-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Folders ({folders.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {folders.map((folder) => (
              <div
                key={folder.id}
                className="group rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] hover:border-[#A78BFA]/40 p-3.5 transition-all flex items-center justify-between gap-3"
              >
                <Link
                  href={`/dashboard/folders/${folder.id}`}
                  className="flex items-center gap-3 min-w-0 flex-1"
                >
                  <div
                    className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: `${folder.color}18`,
                      border: `1px solid ${folder.color}40`,
                    }}
                  >
                    <Folder className="w-4 h-4" style={{ color: folder.color }} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[var(--text-main)] truncate">
                      {folder.name}
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)] truncate">
                      {folder.fileCount ?? 0} files · {folder.childCount ?? 0}{" "}
                      folders
                    </p>
                  </div>
                </Link>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleFavorite({ folderId: folder.id })}
                    className={`p-1 rounded-lg ${
                      folder.isFavorite
                        ? "text-[#F59E0B]"
                        : "text-[var(--text-secondary)] opacity-60 group-hover:opacity-100"
                    }`}
                    title="Favorite folder"
                  >
                    <Star
                      className="w-3.5 h-3.5"
                      fill={folder.isFavorite ? "currentColor" : "none"}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setRenamingFolder({ id: folder.id, name: folder.name })
                    }
                    className="p-1 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-main)] opacity-60 group-hover:opacity-100"
                    title="Rename folder"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmDelete({
                        open: true,
                        type: "folder",
                        id: folder.id,
                        name: folder.name,
                      })
                    }
                    className="p-1 rounded-lg text-[var(--text-secondary)] hover:text-[#EF4444] opacity-60 group-hover:opacity-100"
                    title="Delete folder"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Files Section */}
      {!loading && files.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Files ({pagination.total})
            </h2>
            <button
              type="button"
              onClick={toggleSelectAll}
              className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-main)]"
            >
              {selectedIds.length === files.length ? (
                <CheckSquare className="w-3.5 h-3.5 text-[#A78BFA]" />
              ) : (
                <Square className="w-3.5 h-3.5" />
              )}
              Select all
            </button>
          </div>

          {viewMode === "grid" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {files.map((file) => {
                const cat = getCategoryMeta(file.category);
                const selected = selectedIds.includes(file.id);
                return (
                  <div
                    key={file.id}
                    className={`group rounded-2xl bg-[var(--bg-card)] border p-4 transition-all flex flex-col justify-between gap-3 ${
                      selected
                        ? "border-[#A78BFA] ring-1 ring-[#A78BFA]/40"
                        : "border-[var(--border-subtle)] hover:border-[#A78BFA]/35"
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => toggleSelect(file.id)}
                            className="text-[var(--text-secondary)] hover:text-[#A78BFA]"
                            aria-label={`Select ${file.name}`}
                          >
                            {selected ? (
                              <CheckSquare className="w-4 h-4 text-[#A78BFA]" />
                            ) : (
                              <Square className="w-4 h-4" />
                            )}
                          </button>
                          <FileIcon
                            fileId={file.id}
                            extension={file.extension}
                            name={file.name}
                            showThumbnail
                          />
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => toggleFavorite({ fileId: file.id })}
                            className={`p-1 rounded-lg ${
                              file.isFavorite
                                ? "text-[#F59E0B]"
                                : "text-[var(--text-secondary)] hover:text-[var(--text-main)]"
                            }`}
                            title="Toggle favorite"
                          >
                            <Star
                              className="w-3.5 h-3.5"
                              fill={file.isFavorite ? "currentColor" : "none"}
                            />
                          </button>
                          <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-white/[0.06] text-[var(--text-secondary)]">
                            .{file.extension}
                          </span>
                        </div>
                      </div>

                      <Link
                        href={`/dashboard/files/${file.id}`}
                        className="mt-3 block group/link"
                      >
                        <p className="text-sm font-medium text-[var(--text-main)] group-hover/link:text-[#A78BFA] truncate transition-colors">
                          {file.name}
                        </p>
                        <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                          {file.subject || cat.shortLabel}
                          {file.practicalNumber
                            ? ` · Practical ${file.practicalNumber}`
                            : ""}
                          {file.assignmentNumber
                            ? ` · Assignment ${file.assignmentNumber}`
                            : ""}
                        </p>
                      </Link>
                    </div>

                    <div className="pt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                      <span>
                        {formatBytes(file.sizeBytes)} · {formatDate(file.updatedAt)}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => router.push(`/dashboard/files/${file.id}`)}
                          title="Preview"
                          className="p-1 rounded hover:bg-white/5 hover:text-[var(--text-main)]"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <a
                          href={`/api/files/${file.id}/download`}
                          title="Download"
                          className="p-1 rounded hover:bg-white/5 hover:text-[var(--text-main)]"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => setEditingFile(file)}
                          title="Edit metadata"
                          className="p-1 rounded hover:bg-white/5 hover:text-[var(--text-main)]"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setMoveCopyState({
                              open: true,
                              mode: "copy",
                              fileIds: [file.id],
                            })
                          }
                          title="Copy to folder"
                          className="p-1 rounded hover:bg-white/5 hover:text-[var(--text-main)]"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDelete({
                              open: true,
                              type: "file",
                              id: file.id,
                              name: file.name,
                            })
                          }
                          title="Move to Trash"
                          className="p-1 rounded hover:bg-white/5 hover:text-[#EF4444]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                    <th className="py-3 px-4 w-8"></th>
                    <th className="py-3 px-3 font-medium">Name</th>
                    <th className="py-3 px-3 font-medium hidden md:table-cell">
                      Subject
                    </th>
                    <th className="py-3 px-3 font-medium hidden lg:table-cell">
                      Category
                    </th>
                    <th className="py-3 px-3 font-medium">Size</th>
                    <th className="py-3 px-3 font-medium hidden sm:table-cell">
                      Uploaded
                    </th>
                    <th className="py-3 px-3 font-medium hidden xl:table-cell">
                      Modified
                    </th>
                    <th className="py-3 px-4 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {files.map((file) => {
                    const cat = getCategoryMeta(file.category);
                    const selected = selectedIds.includes(file.id);
                    return (
                      <tr
                        key={file.id}
                        className="hover:bg-white/[0.025] transition-colors"
                      >
                        <td className="py-2.5 px-4">
                          <button
                            type="button"
                            onClick={() => toggleSelect(file.id)}
                          >
                            {selected ? (
                              <CheckSquare className="w-4 h-4 text-[#A78BFA]" />
                            ) : (
                              <Square className="w-4 h-4 text-[var(--text-secondary)]" />
                            )}
                          </button>
                        </td>
                        <td className="py-2.5 px-3">
                          <Link
                            href={`/dashboard/files/${file.id}`}
                            className="flex items-center gap-2.5 font-medium text-[var(--text-main)] hover:text-[#A78BFA]"
                          >
                            <FileIcon
                              fileId={file.id}
                              extension={file.extension}
                              size="sm"
                            />
                            <span className="truncate max-w-[220px]">
                              {file.name}
                            </span>
                            <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-white/[0.06] text-[var(--text-secondary)]">
                              .{file.extension}
                            </span>
                          </Link>
                        </td>
                        <td className="py-2.5 px-3 hidden md:table-cell text-[var(--text-secondary)]">
                          {file.subject || "—"}
                        </td>
                        <td className="py-2.5 px-3 hidden lg:table-cell text-[var(--text-secondary)]">
                          {cat.shortLabel}
                        </td>
                        <td className="py-2.5 px-3 text-[var(--text-secondary)]">
                          {formatBytes(file.sizeBytes)}
                        </td>
                        <td className="py-2.5 px-3 hidden sm:table-cell text-[var(--text-secondary)]">
                          {formatDate(file.createdAt)}
                        </td>
                        <td className="py-2.5 px-3 hidden xl:table-cell text-[var(--text-secondary)]">
                          {formatDate(file.updatedAt)}
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => toggleFavorite({ fileId: file.id })}
                              className={`p-1 rounded ${
                                file.isFavorite
                                  ? "text-[#F59E0B]"
                                  : "text-[var(--text-secondary)]"
                              }`}
                            >
                              <Star
                                className="w-3.5 h-3.5"
                                fill={file.isFavorite ? "currentColor" : "none"}
                              />
                            </button>
                            <a
                              href={`/api/files/${file.id}/download`}
                              className="p-1 rounded text-[var(--text-secondary)] hover:text-[var(--text-main)]"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </a>
                            <button
                              type="button"
                              onClick={() => setEditingFile(file)}
                              className="p-1 rounded text-[var(--text-secondary)] hover:text-[var(--text-main)]"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setMoveCopyState({
                                  open: true,
                                  mode: "move",
                                  fileIds: [file.id],
                                })
                              }
                              className="p-1 rounded text-[var(--text-secondary)] hover:text-[var(--text-main)]"
                            >
                              <FolderInput className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDelete({
                                  open: true,
                                  type: "file",
                                  id: file.id,
                                  name: file.name,
                                })
                              }
                              className="p-1 rounded text-[var(--text-secondary)] hover:text-[#EF4444]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-xs text-[var(--text-secondary)]">
              <span>
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Empty State */}
      {!loading && files.length === 0 && folders.length === 0 && (
        <div className="rounded-2xl bg-[var(--bg-card)] border border-dashed border-[var(--border-subtle)] py-16 px-6 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#A78BFA]/10 border border-[#A78BFA]/25 flex items-center justify-center text-[#A78BFA] mx-auto mb-3.5">
            <Upload className="w-5 h-5" />
          </div>
          <h3 className="text-base font-medium text-[var(--text-main)]">
            No resources here yet
          </h3>
          <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-sm mx-auto">
            Upload practical codes, assignments, PDFs, or create folders to
            organize your academic work.
          </p>
          <div className="mt-5 flex items-center justify-center gap-2.5">
            {showFolders && (
              <button
                type="button"
                onClick={() => openCreateFolder(folderId || null)}
                className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-medium hover:bg-white/5"
              >
                Create Folder
              </button>
            )}
            <button
              type="button"
              onClick={() => openUpload(folderId || null)}
              className="px-4 py-2 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-medium"
            >
              Upload Files
            </button>
          </div>
        </div>
      )}

      {/* Modals */}
      <FileMetadataModal
        file={editingFile}
        open={Boolean(editingFile)}
        onClose={() => setEditingFile(null)}
        onSaved={triggerRefresh}
      />

      <MoveCopyModal
        open={moveCopyState.open}
        mode={moveCopyState.mode}
        title={
          moveCopyState.mode === "move"
            ? `Move ${moveCopyState.fileIds.length} file(s)`
            : "Copy file to folder"
        }
        onClose={() =>
          setMoveCopyState({ open: false, mode: "move", fileIds: [] })
        }
        onSubmit={handleMoveOrCopy}
      />

      <ConfirmDialog
        open={confirmDelete.open}
        destructive
        title={
          confirmDelete.type === "bulk"
            ? `Move ${selectedIds.length} files to Trash?`
            : `Move "${confirmDelete.name}" to Trash?`
        }
        description="Deleted items are moved to Trash and can be restored anytime before permanent deletion."
        confirmLabel="Move to Trash"
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDelete({ open: false, type: "file" })}
      />

      {renamingFolder && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <form
            onSubmit={handleRenameFolder}
            className="w-full max-w-sm rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Rename Folder</h3>
              <button
                type="button"
                onClick={() => setRenamingFolder(null)}
                className="text-[var(--text-secondary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              autoFocus
              required
              value={renamingFolder.name}
              onChange={(e) =>
                setRenamingFolder({ ...renamingFolder, name: e.target.value })
              }
              className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenamingFolder(null)}
                className="px-3.5 py-1.5 rounded-lg text-xs border border-[var(--border-subtle)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[#8B5CF6] text-white"
              >
                Rename
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
