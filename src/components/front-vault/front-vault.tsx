"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Search,
  LayoutDashboard,
  Code2,
  Upload,
  FolderPlus,
  ChevronRight,
  LayoutGrid,
  List,
  ArrowUpDown,
  Eye,
  Download,
  Edit3,
  FolderInput,
  Copy,
  Star,
  Trash2,
  Check,
  Sparkles,
  FolderOpen,
  ArrowLeft,
  Calendar,
  FileText,
  FileArchive,
  Presentation,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";
import { SnowfallBackdrop } from "@/components/ui/snowfall-backdrop";
import {
  FairyLightsStrand,
  GoldenDivider,
  PineCornerDecoration,
} from "@/components/front-vault/christmas-decor";
import { ChristmasFolderIcon } from "@/components/front-vault/christmas-folder-icon";
import { BottomUploadSection } from "@/components/front-vault/bottom-upload-section";
import { FilePreviewModal } from "@/components/front-vault/file-preview-modal";
import { FileMetadataModal } from "@/components/explorer/file-metadata-modal";
import { MoveCopyModal } from "@/components/explorer/move-copy-modal";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FileIcon } from "@/components/explorer/file-icon";
import { useWorkspace } from "@/components/providers/workspace-context";
import { useToast } from "@/components/providers/toast-provider";
import { BRAND_NAME, BRAND_TAGLINE } from "@/lib/constants";
import {
  formatBytes,
  formatDate,
  getCategoryMeta,
  isArchiveExtension,
  isCodeExtension,
  isImageExtension,
  isPdfExtension,
  isTextExtension,
} from "@/lib/format";
import type { FileItem, FolderItem } from "@/types/academic";

function buildFolderDescription(folder: FolderItem): string {
  const meta = [folder.subject, folder.semester, folder.academicYear]
    .filter(Boolean)
    .join(" · ");
  if (meta) return meta;
  return getCategoryMeta(folder.category).description;
}

export function FrontVault() {
  const {
    user,
    refreshTick,
    triggerRefresh,
    openCreateFolder,
    openSearch,
  } = useWorkspace();
  const { toast } = useToast();

  // Folders & Navigation
  const [rootFolders, setRootFolders] = useState<FolderItem[]>([]);
  const [allFolders, setAllFolders] = useState<FolderItem[]>([]);
  const [folderCategoryFilter, setFolderCategoryFilter] = useState("ALL");

  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [selectedFolder, setSelectedFolder] = useState<FolderItem | null>(null);
  const [breadcrumbs, setBreadcrumbs] = useState<Array<{ id: string; name: string }>>([]);
  const [subfolders, setSubfolders] = useState<FolderItem[]>([]);
  const [files, setFiles] = useState<FileItem[]>([]);
  const [loadingFolders, setLoadingFolders] = useState(true);
  const [loadingFiles, setLoadingFiles] = useState(true);

  // Explorer View & Sort
  const [viewMode, setViewMode] = useState<"grid" | "list">(
    user.defaultView === "list" ? "list" : "grid"
  );
  const [sortBy, setSortBy] = useState<"name" | "extension" | "updatedAt" | "sizeBytes">("updatedAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [fileSearch, setFileSearch] = useState("");

  // Upload Section Tab & Scroll
  const [uploadTab, setUploadTab] = useState<"upload" | "paste">("upload");

  // Preview, Edit, Move/Copy, Delete, Copy-Code state
  const [previewFile, setPreviewFile] = useState<FileItem | null>(null);
  const [editingFile, setEditingFile] = useState<FileItem | null>(null);
  const [moveCopyState, setMoveCopyState] = useState<{
    open: boolean;
    mode: "move" | "copy";
    fileIds: string[];
  }>({ open: false, mode: "move", fileIds: [] });
  const [deleteTarget, setDeleteTarget] = useState<{
    open: boolean;
    type: "file" | "folder";
    id: string;
    name: string;
  }>({ open: false, type: "file", id: "", name: "" });
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const folderContentsRef = React.useRef<HTMLElement | null>(null);

  const loadRootFolders = useCallback(async () => {
    try {
      const [rootRes, allRes] = await Promise.all([
        fetch("/api/folders?parentId=root&sort=name&order=asc"),
        fetch("/api/folders?includeAll=1&sort=name&order=asc"),
      ]);
      if (rootRes.ok) {
        const d = await rootRes.json();
        setRootFolders(d.folders || []);
      }
      if (allRes.ok) {
        const d = await allRes.json();
        setAllFolders(d.folders || []);
      }
    } finally {
      setLoadingFolders(false);
    }
  }, []);

  const loadFolderContents = useCallback(
    async (folderId: string | null) => {
      try {
        if (folderId) {
          const res = await fetch(`/api/folders/${folderId}?includeSnippets=1`);
          if (res.ok) {
            const data = await res.json();
            setSelectedFolder(data.folder);
            setBreadcrumbs(data.breadcrumbs || []);
            setSubfolders(data.children || []);
            setFiles(data.files || []);
            return;
          }
        }

        // Fallback: root vault files
        setSelectedFolder(null);
        setBreadcrumbs([]);
        setSubfolders([]);
        const res = await fetch(
          `/api/files?includeSnippets=1&sort=${sortBy}&order=${sortOrder}&limit=48`
        );
        if (res.ok) {
          const data = await res.json();
          setFiles(data.files || []);
        }
      } finally {
        setLoadingFiles(false);
      }
    },
    [sortBy, sortOrder]
  );

  useEffect(() => {
    const t = setTimeout(() => {
      void loadRootFolders();
      void loadFolderContents(activeFolderId);
    }, 0);
    return () => clearTimeout(t);
  }, [loadRootFolders, loadFolderContents, activeFolderId, refreshTick]);

  function openFolder(folderId: string | null, shouldScroll = true) {
    setLoadingFiles(true);
    setActiveFolderId(folderId);
    if (shouldScroll && folderContentsRef.current) {
      folderContentsRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function scrollToUpload(tab: "upload" | "paste") {
    setUploadTab(tab);
    const el = document.getElementById("upload-vault");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  async function handleCopyCode(file: FileItem) {
    try {
      const res = await fetch(`/api/files/${file.id}/content`);
      if (!res.ok) {
        toast({ title: "Could not load file to copy", type: "error" });
        return;
      }
      const text = await res.text();
      await navigator.clipboard.writeText(text);
      setCopiedId(file.id);
      toast({ title: `Copied ${file.name} to clipboard`, type: "success" });
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast({ title: "Copy failed", type: "error" });
    }
  }

  async function handleToggleFavorite(file: FileItem) {
    const res = await fetch("/api/favorites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileId: file.id }),
    });
    if (res.ok) {
      void loadFolderContents(activeFolderId);
    }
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
        toast({ title: "File moved", type: "success" });
        triggerRefresh();
      }
    } else if (moveCopyState.fileIds[0]) {
      const res = await fetch(`/api/files/${moveCopyState.fileIds[0]}/copy`, {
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

  async function handleConfirmDelete() {
    const endpoint =
      deleteTarget.type === "folder"
        ? `/api/folders/${deleteTarget.id}`
        : `/api/files/${deleteTarget.id}`;
    const res = await fetch(endpoint, { method: "DELETE" });
    if (res.ok) {
      toast({ title: `Moved "${deleteTarget.name}" to Trash`, type: "info" });
      if (deleteTarget.type === "folder" && activeFolderId === deleteTarget.id) {
        setActiveFolderId(null);
        setSelectedFolder(null);
      }
      triggerRefresh();
    }
    setDeleteTarget({ open: false, type: "file", id: "", name: "" });
  }

  const filteredRootFolders = rootFolders.filter((f) => {
    if (folderCategoryFilter === "ALL") return true;
    if (folderCategoryFilter === "NOTES_AND_DOCS") {
      return f.category === "NOTES" || f.category === "PRESENTATIONS";
    }
    return f.category === folderCategoryFilter;
  });

  const sortedAndFilteredFiles = [...files]
    .filter((f) => {
      if (!fileSearch.trim()) return true;
      const q = fileSearch.toLowerCase();
      return (
        f.name.toLowerCase().includes(q) ||
        (f.subject || "").toLowerCase().includes(q) ||
        (f.programmingLanguage || "").toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      const dir = sortOrder === "asc" ? 1 : -1;
      if (sortBy === "name") return a.name.localeCompare(b.name) * dir;
      if (sortBy === "extension")
        return a.extension.localeCompare(b.extension) * dir;
      if (sortBy === "sizeBytes") return (a.sizeBytes - b.sizeBytes) * dir;
      return (
        (new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime()) * dir
      );
    });

  return (
    <div className="min-h-screen bg-[#080D0A] text-[#F5F5F0] winter-forest-bg relative flex flex-col">
      <SnowfallBackdrop />

      {/* 1. NAVIGATION BAR */}
      <header className="sticky top-0 z-40 border-b border-[#E8BD55]/20 bg-[#080D0A]/85 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link
            href="/"
            onClick={() => openFolder(null, false)}
            className="shrink-0"
          >
            <BrandLogo size="md" />
          </Link>

          <button
            type="button"
            onClick={openSearch}
            className="hidden md:flex items-center justify-between gap-3 flex-1 max-w-md px-4 py-2 rounded-xl bg-[#0D1711] border border-[#E8BD55]/25 hover:border-[#E8BD55]/55 text-xs text-[#A4B0A6] transition-colors"
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Search className="w-3.5 h-3.5 text-[#E8BD55] shrink-0" />
              <span className="truncate">
                Search codes, practicals, assignments...
              </span>
            </span>
            <kbd className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-[#111E16] border border-[#E8BD55]/20 text-[#F5D98B]">
              Ctrl K
            </kbd>
          </button>

          <nav className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openSearch}
              className="md:hidden p-2 rounded-xl bg-[#111E16] border border-[#E8BD55]/25 text-[#E8BD55]"
              aria-label="Search"
            >
              <Search className="w-4 h-4" />
            </button>
            <Link
              href="/dashboard"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#111E16] hover:bg-[#17251C] border border-[#E8BD55]/25 text-xs font-medium text-[#F5F5F0] transition-colors"
            >
              <LayoutDashboard className="w-3.5 h-3.5 text-[#E8BD55]" />
              Full Dashboard
            </Link>
            <button
              type="button"
              onClick={() => scrollToUpload("paste")}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#111E16] hover:bg-[#17251C] border border-[#16A34A]/40 text-xs font-medium text-[#F5F5F0] transition-colors"
            >
              <Code2 className="w-3.5 h-3.5 text-[#16A34A]" />
              Paste Code
            </button>
            <button
              type="button"
              onClick={() => scrollToUpload("upload")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#E8BD55] to-[#F5D98B] hover:opacity-95 text-[#080D0A] text-xs font-semibold transition-all shadow-md shadow-black/30"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Files</span>
            </button>
          </nav>
        </div>
      </header>

      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pb-16 space-y-12">
        {/* 2. CHRISTMAS WELCOME SECTION (Compact) */}
        <section className="relative mt-5 rounded-3xl bg-gradient-to-br from-[#0D1711] via-[#111E16] to-[#080D0A] border border-[#E8BD55]/25 overflow-hidden shadow-2xl">
          <FairyLightsStrand />
          <PineCornerDecoration position="top-left" />
          <PineCornerDecoration position="top-right" />

          <div className="relative z-10 px-6 sm:px-10 py-8 sm:py-10 text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#17251C] border border-[#E8BD55]/35 text-[11px] sm:text-xs font-medium text-[#F5D98B] mb-4">
              <span>✦ Your academic work. One place. Always accessible.</span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-semibold tracking-tight text-[#F5F5F0] leading-tight">
              Welcome to Your{" "}
              <span className="bg-gradient-to-r from-[#F5D98B] via-[#E8BD55] to-[#F5F5F0] bg-clip-text text-transparent">
                Winter Vault.
              </span>
            </h1>

            <p className="mt-3 text-sm sm:text-base text-[#A4B0A6] leading-relaxed">
              Your practicals, assignments, codes, and academic resources —
              safely organized in one place.
            </p>

            <div className="mt-5 max-w-md mx-auto">
              <GoldenDivider />
            </div>
          </div>
        </section>

        {/* 3. YOUR ACADEMIC VAULT — LARGE ATTRACTIVE FOLDER GRID (Centerpiece) */}
        <section id="academic-vault" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-widest text-[#E8BD55]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Curated Collections</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F5F5F0] mt-1">
                Your Academic Vault
              </h2>
              <p className="text-sm text-[#A4B0A6] mt-1">
                Choose a folder to explore your academic resources.
              </p>
            </div>

            <button
              type="button"
              onClick={() => openCreateFolder(null)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#17452D] to-[#16A34A]/80 hover:from-[#16A34A] hover:to-[#17452D] border border-[#E8BD55]/45 text-[#F5F5F0] text-xs sm:text-sm font-semibold transition-all shadow-lg"
            >
              <FolderPlus className="w-4 h-4 text-[#F5D98B]" />
              Create New Folder
            </button>
          </div>

          {/* Category Filter Chips */}
          <div className="flex items-center gap-2 flex-wrap">
            {[
              { id: "ALL", label: "All Folders" },
              { id: "PROGRAMMING_CODES", label: "Programming Codes" },
              { id: "PRACTICAL_LABS", label: "Practical Labs" },
              { id: "ASSIGNMENTS", label: "Assignments" },
              { id: "NOTES_AND_DOCS", label: "Notes & PDFs" },
              { id: "PROJECTS", label: "Projects" },
            ].map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setFolderCategoryFilter(chip.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-medium border transition-all ${
                  folderCategoryFilter === chip.id
                    ? "bg-[#E8BD55]/15 border-[#E8BD55]/60 text-[#F5D98B]"
                    : "bg-[#111E16] border-[#E8BD55]/15 text-[#A4B0A6] hover:text-[#F5F5F0] hover:border-[#E8BD55]/35"
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>

          {/* Large Folder Grid */}
          {loadingFolders ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-56 rounded-2xl bg-[#111E16] border border-[#E8BD55]/15 animate-pulse"
                />
              ))}
            </div>
          ) : filteredRootFolders.length === 0 ? (
            <div className="rounded-2xl bg-[#111E16] border border-dashed border-[#E8BD55]/30 py-14 px-6 text-center space-y-3">
              <ChristmasFolderIcon category="PROGRAMMING_CODES" size="xl" className="mx-auto" />
              <h3 className="text-base font-semibold text-[#F5F5F0]">
                No folders in this category yet
              </h3>
              <p className="text-xs text-[#A4B0A6] max-w-md mx-auto">
                Create a folder for Programming Codes, Practical Labs,
                Assignments, Data Structures, or Computer Architecture.
              </p>
              <button
                type="button"
                onClick={() => openCreateFolder(null)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#E8BD55] text-[#080D0A] text-xs font-semibold"
              >
                <FolderPlus className="w-4 h-4" />
                Create First Folder
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
              {filteredRootFolders.map((folder) => {
                const cat = getCategoryMeta(folder.category);
                const isActive = selectedFolder?.id === folder.id;
                const fileCount = folder.fileCount ?? 0;

                return (
                  <div
                    key={folder.id}
                    onClick={() => openFolder(folder.id, true)}
                    className={`group cursor-pointer relative rounded-2xl p-4 sm:p-6 border transition-all duration-300 flex flex-col justify-between gap-4 hover:-translate-y-1 ${
                      isActive
                        ? "bg-[#17251C] border-[#E8BD55] shadow-[0_14px_34px_rgba(232,189,85,0.12)]"
                        : "bg-[#111E16] hover:bg-[#17251C] border-[#E8BD55]/20 hover:border-[#E8BD55]/65 shadow-lg shadow-black/30"
                    }`}
                  >
                    {/* Top row: Category pill + delete button */}
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className="text-[10px] sm:text-[11px] font-medium px-2.5 py-0.5 rounded-full border truncate"
                        style={{
                          backgroundColor:
                            folder.category === "ASSIGNMENTS"
                              ? "rgba(101, 29, 45, 0.55)"
                              : "rgba(23, 69, 45, 0.55)",
                          borderColor: "rgba(232, 189, 85, 0.3)",
                          color: "#F5D98B",
                        }}
                      >
                        {cat.shortLabel}
                      </span>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteTarget({
                            open: true,
                            type: "folder",
                            id: folder.id,
                            name: folder.name,
                          });
                        }}
                        title="Move folder to Trash"
                        className="opacity-0 group-hover:opacity-100 p-1 rounded-lg text-[#A4B0A6] hover:text-[#EF4444] transition-opacity"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Large 3D Christmas Folder Illustration */}
                    <div className="py-1 flex justify-center">
                      <ChristmasFolderIcon
                        category={folder.category}
                        color={folder.color}
                        size="xl"
                        className="transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>

                    {/* Folder Meta */}
                    <div className="space-y-1.5">
                      <h3 className="text-sm sm:text-base font-semibold text-[#F5F5F0] group-hover:text-[#F5D98B] truncate transition-colors">
                        {folder.name}
                      </h3>
                      <p className="text-[11px] sm:text-xs text-[#A4B0A6] line-clamp-2 min-h-[2rem] leading-relaxed">
                        {buildFolderDescription(folder)}
                      </p>
                      <div className="pt-2 border-t border-[#E8BD55]/15 flex items-center justify-between text-[11px] text-[#A4B0A6]">
                        <span className="font-medium text-[#E8BD55]">
                          {fileCount} {fileCount === 1 ? "file" : "files"}
                        </span>
                        <span className="truncate ml-2">
                          {formatDate(folder.updatedAt)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 4. SELECTED FOLDER CONTENTS — ORGANIZED FILES AND DOCUMENTS */}
        <section
          ref={folderContentsRef}
          className="rounded-3xl bg-[#0D1711]/90 border border-[#E8BD55]/25 p-5 sm:p-7 space-y-6 shadow-2xl"
        >
          {/* Breadcrumbs */}
          <nav className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-1.5 text-xs text-[#A4B0A6] flex-wrap">
              <button
                type="button"
                onClick={() => openFolder(null, false)}
                className="hover:text-[#F5D98B] transition-colors"
              >
                Home
              </button>
              <ChevronRight className="w-3.5 h-3.5 opacity-60" />
              <button
                type="button"
                onClick={() => openFolder(null, false)}
                className={`transition-colors ${
                  !selectedFolder
                    ? "text-[#E8BD55] font-medium"
                    : "hover:text-[#F5D98B]"
                }`}
              >
                Academic Vault
              </button>
              {breadcrumbs.map((crumb) => (
                <React.Fragment key={crumb.id}>
                  <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                  <button
                    type="button"
                    onClick={() => openFolder(crumb.id, false)}
                    className={`transition-colors ${
                      selectedFolder?.id === crumb.id
                        ? "text-[#E8BD55] font-semibold"
                        : "hover:text-[#F5D98B]"
                    }`}
                  >
                    {crumb.name}
                  </button>
                </React.Fragment>
              ))}
            </div>

            {selectedFolder && (
              <button
                type="button"
                onClick={() => openFolder(null, false)}
                className="inline-flex items-center gap-1.5 text-xs text-[#E8BD55] hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Show All Vault Files
              </button>
            )}
          </nav>

          {/* Open Folder Top Header */}
          {selectedFolder ? (
            <div className="rounded-2xl bg-[#111E16] border border-[#E8BD55]/25 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <ChristmasFolderIcon
                  category={selectedFolder.category}
                  color={selectedFolder.color}
                  size="lg"
                  className="shrink-0"
                />
                <div className="min-w-0">
                  <h3 className="text-lg sm:text-xl font-semibold text-[#F5F5F0] truncate">
                    {selectedFolder.name}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#A4B0A6] mt-0.5">
                    {buildFolderDescription(selectedFolder)}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-[#A4B0A6]">
                    <span className="text-[#E8BD55] font-medium">
                      {files.length} {files.length === 1 ? "file" : "files"}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      Created {formatDate(selectedFolder.createdAt)}
                    </span>
                    <span>
                      Last modified {formatDate(selectedFolder.updatedAt)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openCreateFolder(selectedFolder.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#17251C] hover:bg-[#17452D] border border-[#E8BD55]/30 text-xs font-medium text-[#F5F5F0]"
                >
                  <FolderPlus className="w-3.5 h-3.5 text-[#E8BD55]" />
                  New Subfolder
                </button>
                <button
                  type="button"
                  onClick={() => scrollToUpload("upload")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E8BD55] hover:bg-[#F5D98B] text-[#080D0A] text-xs font-semibold"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Upload Here
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-lg sm:text-xl font-semibold text-[#F5F5F0] inline-flex items-center gap-2">
                  <FolderOpen className="w-5 h-5 text-[#E8BD55]" />
                  All Vault Files &amp; Documents
                </h3>
                <p className="text-xs text-[#A4B0A6] mt-0.5">
                  Click any folder above to open its dedicated view, or preview
                  and copy files directly below.
                </p>
              </div>
            </div>
          )}

          {/* Subfolders Strip (if open folder has subfolders) */}
          {subfolders.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#A4B0A6]">
                Subfolders ({subfolders.length})
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {subfolders.map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => openFolder(sub.id, false)}
                    className="group rounded-xl bg-[#111E16] hover:bg-[#17251C] border border-[#E8BD55]/20 hover:border-[#E8BD55]/55 p-3 flex items-center gap-3 text-left transition-all"
                  >
                    <ChristmasFolderIcon
                      category={sub.category}
                      color={sub.color}
                      size="md"
                      className="shrink-0 group-hover:scale-105 transition-transform"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#F5F5F0] truncate">
                        {sub.name}
                      </p>
                      <p className="text-[11px] text-[#A4B0A6]">
                        {sub.fileCount ?? 0} files
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Explorer Controls: Filter, Sort, Grid / List Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E8BD55]/15">
            <input
              type="text"
              value={fileSearch}
              onChange={(e) => setFileSearch(e.target.value)}
              placeholder="Filter files in this view..."
              className="w-full sm:w-64 rounded-xl bg-[#111E16] border border-[#E8BD55]/20 focus:border-[#E8BD55] focus:outline-none px-3.5 py-2 text-xs text-[#F5F5F0] placeholder:text-[#A4B0A6]/70"
            />

            <div className="flex items-center gap-2.5">
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-[#111E16] border border-[#E8BD55]/20 px-3 py-1.5 text-xs">
                <ArrowUpDown className="w-3.5 h-3.5 text-[#E8BD55]" />
                <select
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(
                      e.target.value as
                        | "name"
                        | "extension"
                        | "updatedAt"
                        | "sizeBytes"
                    )
                  }
                  className="bg-transparent text-[#F5F5F0] focus:outline-none"
                  aria-label="Sort files"
                >
                  <option value="updatedAt" className="bg-[#111E16]">
                    Date Modified
                  </option>
                  <option value="name" className="bg-[#111E16]">
                    Filename
                  </option>
                  <option value="extension" className="bg-[#111E16]">
                    File Type
                  </option>
                  <option value="sizeBytes" className="bg-[#111E16]">
                    Size
                  </option>
                </select>
                <button
                  type="button"
                  onClick={() =>
                    setSortOrder((o) => (o === "asc" ? "desc" : "asc"))
                  }
                  className="font-mono text-[11px] text-[#E8BD55] px-1"
                >
                  {sortOrder.toUpperCase()}
                </button>
              </div>

              <div className="inline-flex rounded-xl bg-[#111E16] border border-[#E8BD55]/20 p-1">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  className={`p-1.5 rounded-lg transition-colors ${
                    viewMode === "grid"
                      ? "bg-[#E8BD55] text-[#080D0A]"
                      : "text-[#A4B0A6] hover:text-[#F5F5F0]"
                  }`}
                  aria-label="Grid view"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  className={`p-1.5 rounded-lg transition-colors ${
                    viewMode === "list"
                      ? "bg-[#E8BD55] text-[#080D0A]"
                      : "text-[#A4B0A6] hover:text-[#F5F5F0]"
                  }`}
                  aria-label="List view"
                >
                  <List className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Files Display: Grid View or List View */}
          {loadingFiles ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-44 rounded-2xl bg-[#111E16] border border-[#E8BD55]/15 animate-pulse"
                />
              ))}
            </div>
          ) : sortedAndFilteredFiles.length === 0 ? (
            <div className="rounded-2xl bg-[#111E16]/70 border border-dashed border-[#E8BD55]/25 py-12 px-6 text-center space-y-3">
              <p className="text-sm font-medium text-[#F5F5F0]">
                {selectedFolder
                  ? `"${selectedFolder.name}" has no files yet`
                  : "No academic files match your view"}
              </p>
              <p className="text-xs text-[#A4B0A6]">
                Scroll down to{" "}
                <button
                  type="button"
                  onClick={() => scrollToUpload("upload")}
                  className="text-[#E8BD55] underline"
                >
                  Add to Your Winter Vault
                </button>{" "}
                to upload files or paste code directly into this folder.
              </p>
            </div>
          ) : viewMode === "grid" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {sortedAndFilteredFiles.map((file) => {
                const ext = file.extension.toLowerCase();
                const isCode = isCodeExtension(ext);
                const isImg = isImageExtension(ext);
                const isPdf = isPdfExtension(ext);
                const isZip = isArchiveExtension(ext);
                const isOffice = ["doc", "docx", "ppt", "pptx"].includes(ext);
                const canCopy = isCode || isTextExtension(ext);

                return (
                  <div
                    key={file.id}
                    onClick={() => setPreviewFile(file)}
                    className="group cursor-pointer rounded-2xl bg-[#111E16] hover:bg-[#17251C] border border-[#E8BD55]/20 hover:border-[#E8BD55]/55 p-4 transition-all flex flex-col justify-between gap-3 shadow-md"
                  >
                    <div className="space-y-3">
                      {/* Card Top Row */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {isImg ? (
                            <FileIcon
                              fileId={file.id}
                              extension={file.extension}
                              name={file.name}
                              showThumbnail
                              size="md"
                            />
                          ) : isPdf ? (
                            <div className="w-10 h-10 rounded-xl bg-[#651D2D]/70 border border-[#E8BD55]/35 flex items-center justify-center text-[#F5D98B] shrink-0">
                              <FileText className="w-5 h-5" />
                            </div>
                          ) : isZip ? (
                            <div className="w-10 h-10 rounded-xl bg-[#3B2F13]/70 border border-[#E8BD55]/35 flex items-center justify-center text-[#E8BD55] shrink-0">
                              <FileArchive className="w-5 h-5" />
                            </div>
                          ) : isOffice ? (
                            <div className="w-10 h-10 rounded-xl bg-[#17452D]/80 border border-[#E8BD55]/35 flex items-center justify-center text-[#F5D98B] shrink-0">
                              <Presentation className="w-5 h-5" />
                            </div>
                          ) : (
                            <div className="w-10 h-10 rounded-xl bg-[#17452D] border border-[#E8BD55]/35 flex items-center justify-center text-[10px] font-mono font-bold text-[#F5D98B] shrink-0 uppercase">
                              {ext}
                            </div>
                          )}

                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#F5F5F0] group-hover:text-[#F5D98B] truncate">
                              {file.name}
                            </p>
                            <p className="text-[11px] text-[#A4B0A6] truncate">
                              {[
                                file.programmingLanguage || `.${ext.toUpperCase()}`,
                                formatBytes(file.sizeBytes),
                                formatDate(file.updatedAt),
                              ].join(" · ")}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleToggleFavorite(file);
                          }}
                          className={`p-1 rounded-lg shrink-0 ${
                            file.isFavorite
                              ? "text-[#E8BD55]"
                              : "text-[#A4B0A6] hover:text-[#E8BD55]"
                          }`}
                          title="Favorite"
                        >
                          <Star
                            className="w-4 h-4"
                            fill={file.isFavorite ? "currentColor" : "none"}
                          />
                        </button>
                      </div>

                      {/* Visual Preview Area per File Type */}
                      {isImg && (
                        <div className="h-28 rounded-xl overflow-hidden border border-[#E8BD55]/15 bg-[#080D0A]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={`/api/files/${file.id}/content`}
                            alt={file.name}
                            className="w-full h-full object-cover"
                            loading="lazy"
                          />
                        </div>
                      )}

                      {file.codePreview && (
                        <pre className="rounded-xl bg-[#080D0A] border border-[#E8BD55]/15 p-3 text-[11px] font-mono text-[#A4B0A6] overflow-hidden max-h-24 leading-relaxed">
                          {file.codePreview}
                        </pre>
                      )}

                      {isPdf && (
                        <div className="rounded-xl bg-[#080D0A]/75 border border-[#651D2D]/60 px-3 py-2.5 flex items-center justify-between text-[11px] text-[#A4B0A6]">
                          <span className="text-[#F5D98B] font-medium">
                            PDF Document
                          </span>
                          <span>Click to open embedded reader</span>
                        </div>
                      )}
                    </div>

                    {/* Card Actions */}
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="pt-2.5 border-t border-[#E8BD55]/15 flex items-center justify-between gap-1 text-[11px]"
                    >
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setPreviewFile(file)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#17251C] text-[#F5D98B] hover:bg-[#17452D]"
                        >
                          <Eye className="w-3 h-3" />
                          Preview
                        </button>
                        {canCopy && (
                          <button
                            type="button"
                            onClick={() => void handleCopyCode(file)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#17251C] text-[#E8BD55] hover:bg-[#17452D]"
                          >
                            {copiedId === file.id ? (
                              <Check className="w-3 h-3 text-[#22C55E]" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            {copiedId === file.id ? "Copied" : "Copy"}
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-0.5">
                        <a
                          href={`/api/files/${file.id}/download`}
                          title="Download"
                          className="p-1.5 rounded-lg text-[#A4B0A6] hover:text-[#F5F5F0]"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => setEditingFile(file)}
                          title="Rename / Edit metadata"
                          className="p-1.5 rounded-lg text-[#A4B0A6] hover:text-[#F5F5F0]"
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
                          title="Move"
                          className="p-1.5 rounded-lg text-[#A4B0A6] hover:text-[#F5F5F0]"
                        >
                          <FolderInput className="w-3.5 h-3.5" />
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
                          className="p-1.5 rounded-lg text-[#A4B0A6] hover:text-[#F5F5F0]"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              open: true,
                              type: "file",
                              id: file.id,
                              name: file.name,
                            })
                          }
                          title="Delete"
                          className="p-1.5 rounded-lg text-[#A4B0A6] hover:text-[#EF4444]"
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
            /* LIST VIEW */
            <div className="rounded-2xl bg-[#111E16] border border-[#E8BD55]/20 overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E8BD55]/15 text-[#A4B0A6] bg-[#0D1711]">
                    <th className="py-3 px-4 font-medium">File</th>
                    <th className="py-3 px-3 font-medium">Type</th>
                    <th className="py-3 px-3 font-medium">Size</th>
                    <th className="py-3 px-3 font-medium hidden sm:table-cell">
                      Date Modified
                    </th>
                    <th className="py-3 px-4 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8BD55]/10">
                  {sortedAndFilteredFiles.map((file) => {
                    const canCopy =
                      isCodeExtension(file.extension) ||
                      isTextExtension(file.extension);
                    return (
                      <tr
                        key={file.id}
                        onClick={() => setPreviewFile(file)}
                        className="cursor-pointer hover:bg-[#17251C]/80 transition-colors"
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <FileIcon
                              fileId={file.id}
                              extension={file.extension}
                              size="sm"
                            />
                            <span className="font-medium text-[#F5F5F0] truncate max-w-[240px]">
                              {file.name}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-[#A4B0A6]">
                          {file.programmingLanguage ||
                            `.${file.extension.toUpperCase()}`}
                        </td>
                        <td className="py-3 px-3 text-[#A4B0A6]">
                          {formatBytes(file.sizeBytes)}
                        </td>
                        <td className="py-3 px-3 hidden sm:table-cell text-[#A4B0A6]">
                          {formatDate(file.updatedAt)}
                        </td>
                        <td
                          className="py-3 px-4"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setPreviewFile(file)}
                              title="Preview"
                              className="p-1.5 rounded-lg text-[#F5D98B] hover:bg-[#17452D]"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            {canCopy && (
                              <button
                                type="button"
                                onClick={() => void handleCopyCode(file)}
                                title="Copy code"
                                className="p-1.5 rounded-lg text-[#E8BD55] hover:bg-[#17452D]"
                              >
                                {copiedId === file.id ? (
                                  <Check className="w-3.5 h-3.5 text-[#22C55E]" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                            <a
                              href={`/api/files/${file.id}/download`}
                              title="Download"
                              className="p-1.5 rounded-lg text-[#A4B0A6] hover:text-[#F5F5F0]"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </a>
                            <button
                              type="button"
                              onClick={() => setEditingFile(file)}
                              title="Rename / Edit"
                              className="p-1.5 rounded-lg text-[#A4B0A6] hover:text-[#F5F5F0]"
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
                              title="Move"
                              className="p-1.5 rounded-lg text-[#A4B0A6] hover:text-[#F5F5F0]"
                            >
                              <FolderInput className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleToggleFavorite(file)}
                              title="Favorite"
                              className={`p-1.5 rounded-lg ${
                                file.isFavorite
                                  ? "text-[#E8BD55]"
                                  : "text-[#A4B0A6]"
                              }`}
                            >
                              <Star
                                className="w-3.5 h-3.5"
                                fill={file.isFavorite ? "currentColor" : "none"}
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  open: true,
                                  type: "file",
                                  id: file.id,
                                  name: file.name,
                                })
                              }
                              title="Delete"
                              className="p-1.5 rounded-lg text-[#A4B0A6] hover:text-[#EF4444]"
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
        </section>

        {/* 5. UPLOAD FILES / PASTE CODE SECTION AT THE VERY BOTTOM */}
        <BottomUploadSection
          activeTab={uploadTab}
          onTabChange={setUploadTab}
          defaultFolderId={activeFolderId}
          folders={allFolders}
          onUploadComplete={(targetFolderId) => {
            setActiveFolderId(targetFolderId);
            if (folderContentsRef.current) {
              folderContentsRef.current.scrollIntoView({
                behavior: "smooth",
                block: "start",
              });
            }
          }}
        />
      </main>

      {/* 6. CHRISTMAS FOOTER */}
      <footer className="relative z-10 border-t border-[#E8BD55]/20 bg-[#0D1711]/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row items-center gap-3 text-center sm:text-left">
            <BrandLogo size="sm" />
            <span className="text-xs text-[#A4B0A6]">
              ✦ {BRAND_TAGLINE}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5 text-xs text-[#A4B0A6]">
            <Link
              href="/dashboard"
              className="hover:text-[#E8BD55] transition-colors"
            >
              Dashboard
            </Link>
            <a
              href="#academic-vault"
              className="hover:text-[#E8BD55] transition-colors"
            >
              Academic Vault
            </a>
            <a
              href="#upload-vault"
              className="hover:text-[#E8BD55] transition-colors"
            >
              Upload Resources
            </a>
            <Link
              href="/dashboard/settings"
              className="hover:text-[#E8BD55] transition-colors"
            >
              Settings
            </Link>
            <span className="text-[#F5D98B]/80">
              © {new Date().getFullYear()} {BRAND_NAME}
            </span>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <FilePreviewModal
        file={previewFile}
        open={Boolean(previewFile)}
        onClose={() => setPreviewFile(null)}
        onToggleFavorite={handleToggleFavorite}
      />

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
            ? "Move file to folder"
            : "Copy file to folder"
        }
        onClose={() =>
          setMoveCopyState({ open: false, mode: "move", fileIds: [] })
        }
        onSubmit={handleMoveOrCopy}
      />

      <ConfirmDialog
        open={deleteTarget.open}
        destructive
        title={`Move "${deleteTarget.name}" to Trash?`}
        description="Deleted items are moved to Trash and can be restored anytime."
        confirmLabel="Move to Trash"
        onConfirm={handleConfirmDelete}
        onCancel={() =>
          setDeleteTarget({ open: false, type: "file", id: "", name: "" })
        }
      />
    </div>
  );
}
