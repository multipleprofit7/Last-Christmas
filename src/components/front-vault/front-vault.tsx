"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronRight,
  Download,
  Folder,
  FolderPlus,
  Globe,
  LayoutDashboard,
  Lock,
  Plus,
  Search,
  Trash2,
  Unlock,
  Upload,
} from "lucide-react";
import { SnippetCard } from "@/components/front-vault/snippet-card";
import { EditLockModal } from "@/components/front-vault/edit-lock-modal";
import { BottomUploadSection } from "@/components/front-vault/bottom-upload-section";
import { FilePreviewModal } from "@/components/front-vault/file-preview-modal";
import { FileMetadataModal } from "@/components/explorer/file-metadata-modal";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useWorkspace } from "@/components/providers/workspace-context";
import { useToast } from "@/components/providers/toast-provider";
import { formatDate } from "@/lib/format";
import type { FileItem, FolderItem } from "@/types/academic";

const FILTER_PILLS = [
  { id: "ALL", label: "All" },
  { id: "PDF", label: "PDF" },
  { id: "C", label: "C" },
  { id: "C++", label: "C++" },
  { id: "Python", label: "Python" },
  { id: "Java", label: "Java" },
  { id: "JavaScript", label: "JavaScript" },
] as const;

export function FrontVault() {
  const { refreshTick, triggerRefresh, openCreateFolder, openSearch } =
    useWorkspace();
  const { toast } = useToast();

  // Edit lock state (starts locked / public read-only view)
  const [editUnlocked, setEditUnlocked] = useState(false);
  const [hasEditPin, setHasEditPin] = useState(false);
  const [lockModal, setLockModal] = useState<{
    open: boolean;
    mode: "unlock" | "lock";
  }>({ open: false, mode: "unlock" });

  // Folders & files state
  const [rootFolders, setRootFolders] = useState<FolderItem[]>([]);
  const [allFolders, setAllFolders] = useState<FolderItem[]>([]);
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [selectedFolder, setSelectedFolder] = useState<FolderItem | null>(null);
  const [breadcrumbs, setBreadcrumbs] = useState<Array<{ id: string; name: string }>>([]);
  const [subfolders, setSubfolders] = useState<FolderItem[]>([]);
  const [files, setFiles] = useState<FileItem[]>([]);
  const [loadingFolders, setLoadingFolders] = useState(true);
  const [loadingFiles, setLoadingFiles] = useState(true);

  // Filter & search state
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");

  // Upload & modals
  const [uploadTab, setUploadTab] = useState<"upload" | "paste">("upload");
  const [previewFile, setPreviewFile] = useState<FileItem | null>(null);
  const [editingFile, setEditingFile] = useState<FileItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    open: boolean;
    type: "file" | "folder";
    id: string;
    name: string;
  }>({ open: false, type: "file", id: "", name: "" });

  useEffect(() => {
    fetch("/api/edit-lock")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setEditUnlocked(Boolean(d.unlocked));
          setHasEditPin(Boolean(d.hasPin));
        }
      })
      .catch(() => {});
  }, []);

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

  const loadFolderContents = useCallback(async (folderId: string | null) => {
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

      setSelectedFolder(null);
      setBreadcrumbs([]);
      setSubfolders([]);
      const res = await fetch(
        "/api/files?sort=updatedAt&order=desc&limit=50"
      );
      if (res.ok) {
        const data = await res.json();
        setFiles(data.files || []);
      }
    } finally {
      setLoadingFiles(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadRootFolders();
      void loadFolderContents(activeFolderId);
    }, 0);
    return () => clearTimeout(t);
  }, [loadRootFolders, loadFolderContents, activeFolderId, refreshTick]);

  function openFolder(folderId: string | null) {
    setLoadingFiles(true);
    setActiveFolderId(folderId);
  }

  function scrollToUpload(tab: "upload" | "paste") {
    setUploadTab(tab);
    setTimeout(() => {
      document.getElementById("upload-vault")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 50);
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

  const filteredFiles = files.filter((file) => {
    if (typeFilter !== "ALL") {
      const ext = file.extension.toLowerCase();
      const lang = (file.programmingLanguage || "").toLowerCase();
      if (typeFilter === "PDF" && ext !== "pdf") return false;
      if (typeFilter === "C" && ext !== "c" && lang !== "c") return false;
      if (typeFilter === "C++" && ext !== "cpp" && lang !== "c++") return false;
      if (typeFilter === "Python" && ext !== "py" && lang !== "python")
        return false;
      if (typeFilter === "Java" && ext !== "java" && lang !== "java")
        return false;
      if (typeFilter === "JavaScript" && ext !== "js" && lang !== "javascript")
        return false;
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        file.name.toLowerCase().includes(q) ||
        (file.experimentTitle || "").toLowerCase().includes(q) ||
        (file.description || "").toLowerCase().includes(q) ||
        (file.subject || "").toLowerCase().includes(q) ||
        (file.programmingLanguage || "").toLowerCase().includes(q)
      );
    }

    return true;
  });

  const slug = selectedFolder
    ? selectedFolder.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")
    : "";

  const visibleFolders = selectedFolder ? subfolders : rootFolders;

  return (
    <div className="min-h-screen bg-[#0B0F17] text-[#F8FAFC] flex flex-col">
      {/* Compact Top Bar */}
      <header className="sticky top-0 z-40 border-b border-[#1E293B] bg-[#0B0F17]/90 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          {/* Breadcrumb / Brand Left */}
          <div className="flex items-center gap-2 text-xs sm:text-sm text-[#94A3B8] min-w-0">
            {selectedFolder ? (
              <button
                type="button"
                onClick={() => openFolder(null)}
                className="inline-flex items-center gap-1.5 text-[#94A3B8] hover:text-[#F8FAFC] transition-colors shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>All Folders</span>
              </button>
            ) : (
              <span className="font-semibold text-[#F8FAFC] tracking-tight">
                LAST CHRISTMAS
              </span>
            )}
            {breadcrumbs.map((crumb) => (
              <React.Fragment key={crumb.id}>
                <span className="text-[#475569]">/</span>
                <button
                  type="button"
                  onClick={() => openFolder(crumb.id)}
                  className={`truncate ${
                    selectedFolder?.id === crumb.id
                      ? "text-[#F8FAFC] font-medium"
                      : "hover:text-[#F8FAFC]"
                  }`}
                >
                  {crumb.name}
                </button>
              </React.Fragment>
            ))}
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openSearch}
              title="Global search (Ctrl+K)"
              className="p-2 rounded-lg bg-[#111622] border border-[#263042] text-[#94A3B8] hover:text-[#F8FAFC]"
            >
              <Search className="w-3.5 h-3.5" />
            </button>

            <Link
              href="/dashboard"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111622] hover:bg-[#1A2332] border border-[#263042] text-xs font-medium text-[#E2E8F0]"
            >
              <LayoutDashboard className="w-3.5 h-3.5 text-[#3B82F6]" />
              Dashboard
            </Link>

            {editUnlocked ? (
              <button
                type="button"
                onClick={() => setLockModal({ open: true, mode: "lock" })}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#172554]/60 hover:bg-[#1E3A8A]/60 border border-[#3B82F6]/45 text-xs font-medium text-[#93C5FD] transition-colors"
              >
                <Unlock className="w-3.5 h-3.5" />
                Lock Editing
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setLockModal({ open: true, mode: "unlock" })}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1C160C] hover:bg-[#29200F] border border-[#D97706]/45 text-xs font-medium text-[#FBBF24] transition-colors"
              >
                <Lock className="w-3.5 h-3.5" />
                Unlock Editing
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Container matching screenshot width & clean spacing */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Page / Folder Head (Starts directly from folders — NO Welcome Vault section) */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#052E16]/70 border border-[#16A34A]/40 text-[11px] font-medium text-[#4ADE80]">
                  <Globe className="w-3 h-3" />
                  {editUnlocked ? "Unlocked" : "Public"}
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F8FAFC]">
                {selectedFolder ? selectedFolder.name : "All Folders"}
              </h1>

              <p className="text-xs font-mono text-[#64748B]">
                {selectedFolder ? `/f/${slug}` : "/folders"}
              </p>
            </div>

            {/* Folder Download + Edit Controls */}
            <div className="flex flex-wrap items-center gap-2">
              {selectedFolder && (
                <a
                  href={`/api/folders/${selectedFolder.id}/download`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111622] hover:bg-[#1A2332] border border-[#263042] text-xs font-medium text-[#E2E8F0] transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-[#3B82F6]" />
                  Download Folder (.zip)
                </a>
              )}

              {editUnlocked && (
                <>
                  <button
                    type="button"
                    onClick={() => openCreateFolder(activeFolderId)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111622] hover:bg-[#1A2332] border border-[#263042] text-xs font-medium text-[#E2E8F0]"
                  >
                    <FolderPlus className="w-3.5 h-3.5 text-[#3B82F6]" />
                    {selectedFolder ? "New Subfolder" : "New Folder"}
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToUpload("upload")}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Code / Upload
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Folders Grid (Root folders or Subfolders) */}
          {loadingFolders ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  className="h-20 rounded-xl bg-[#111622] border border-[#263042] animate-pulse"
                />
              ))}
            </div>
          ) : (
            visibleFolders.length > 0 && (
              <div className="space-y-2">
                {selectedFolder && (
                  <p className="text-xs font-medium text-[#94A3B8]">
                    Subfolders ({visibleFolders.length})
                  </p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {visibleFolders.map((folder) => (
                    <div
                      key={folder.id}
                      onClick={() => openFolder(folder.id)}
                      className="group cursor-pointer rounded-xl bg-[#111622] hover:bg-[#161E2E] border border-[#263042] hover:border-[#3B82F6]/60 p-3.5 flex items-center justify-between gap-3 transition-all"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="w-10 h-10 rounded-lg bg-[#1E293B] border border-[#3B82F6]/25 flex items-center justify-center shrink-0">
                          <Folder className="w-5 h-5 text-[#3B82F6]" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#F8FAFC] group-hover:text-[#60A5FA] truncate transition-colors">
                            {folder.name}
                          </p>
                          <p className="text-[11px] text-[#94A3B8] truncate">
                            {folder.fileCount ?? 0} files ·{" "}
                            {formatDate(folder.updatedAt)}
                          </p>
                        </div>
                      </div>

                      <div
                        className="flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <a
                          href={`/api/folders/${folder.id}/download`}
                          title="Download folder as ZIP"
                          className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#3B82F6] hover:bg-[#1E293B]"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </a>
                        {editUnlocked && (
                          <button
                            type="button"
                            onClick={() =>
                              setDeleteTarget({
                                open: true,
                                type: "folder",
                                id: folder.id,
                                name: folder.name,
                              })
                            }
                            title="Delete folder"
                            className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#EF4444] hover:bg-[#1E293B]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <ChevronRight className="w-4 h-4 text-[#64748B]" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )
          )}
        </section>

        {/* Search Input + Language Pill Filters (Matching Reference Image) */}
        <section className="space-y-4">
          <div className="flex flex-col md:flex-row md:items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by title, description..."
                className="w-full rounded-xl bg-[#0D1117] border border-[#263042] focus:border-[#3B82F6] focus:outline-none pl-10 pr-4 py-2.5 text-xs sm:text-sm text-[#F8FAFC] placeholder:text-[#64748B]"
              />
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {FILTER_PILLS.map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setTypeFilter(pill.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                    typeFilter === pill.id
                      ? "bg-[#2563EB] border-[#2563EB] text-white"
                      : "bg-[#111622] border-[#263042] text-[#CBD5E1] hover:border-[#3B82F6]/50"
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>

          {/* Count Row */}
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>
              {filteredFiles.length}{" "}
              {filteredFiles.length === 1 ? "snippet" : "snippets"}
            </span>
          </div>

          {/* Stacked Expandable Code / File Cards */}
          {loadingFiles ? (
            <div className="space-y-3">
              <div className="h-36 rounded-xl bg-[#111622] border border-[#263042] animate-pulse" />
              <div className="h-24 rounded-xl bg-[#111622] border border-[#263042] animate-pulse" />
            </div>
          ) : filteredFiles.length === 0 ? (
            <div className="rounded-xl bg-[#111622] border border-dashed border-[#263042] py-12 px-6 text-center space-y-2.5">
              <p className="text-sm font-medium text-[#F8FAFC]">
                {selectedFolder
                  ? `No files inside "${selectedFolder.name}" yet`
                  : "No snippets or files match your filter"}
              </p>
              <p className="text-xs text-[#94A3B8]">
                {editUnlocked
                  ? "Use Upload Files or Paste Code below to add resources here."
                  : "Click Unlock Editing above to upload files or paste code."}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredFiles.map((file, idx) => (
                <SnippetCard
                  key={file.id}
                  file={file}
                  defaultExpanded={idx === 0}
                  canEdit={editUnlocked}
                  onEdit={(f) => setEditingFile(f)}
                  onDelete={(f) =>
                    setDeleteTarget({
                      open: true,
                      type: "file",
                      id: f.id,
                      name: f.name,
                    })
                  }
                  onOpenFullPreview={(f) => setPreviewFile(f)}
                />
              ))}
            </div>
          )}
        </section>

        {/* Bottom Upload / Paste Code Section (Gated by Edit Lock) */}
        {editUnlocked ? (
          <BottomUploadSection
            activeTab={uploadTab}
            onTabChange={setUploadTab}
            defaultFolderId={activeFolderId}
            folders={allFolders}
            onUploadComplete={(targetFolderId) => {
              setActiveFolderId(targetFolderId);
            }}
          />
        ) : (
          <div className="rounded-xl bg-[#111622] border border-[#263042] px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-[#94A3B8]">
              <Lock className="w-4 h-4 text-[#FBBF24] shrink-0" />
              <span>
                Editing is locked. Visitors can view, copy, and download files &amp;
                folders.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setLockModal({ open: true, mode: "unlock" })}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#1C160C] hover:bg-[#29200F] border border-[#D97706]/45 text-xs font-medium text-[#FBBF24] shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              Unlock Editing to Upload
            </button>
          </div>
        )}
      </main>

      {/* Simple Footer */}
      <footer className="border-t border-[#1E293B] bg-[#0B0F17] py-5">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#64748B]">
          <span>LAST CHRISTMAS · Academic Code &amp; File Vault</span>
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="hover:text-[#F8FAFC]">
              Dashboard
            </Link>
            <Link href="/dashboard/trash" className="hover:text-[#F8FAFC]">
              Trash
            </Link>
            <Link href="/dashboard/settings" className="hover:text-[#F8FAFC]">
              Settings
            </Link>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <EditLockModal
        open={lockModal.open}
        mode={lockModal.mode}
        hasPin={hasEditPin}
        onClose={() => setLockModal((s) => ({ ...s, open: false }))}
        onSuccess={({ unlocked, hasPin }) => {
          setEditUnlocked(unlocked);
          setHasEditPin(hasPin);
        }}
      />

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
