"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  X,
  FileCode2,
  FileText,
  Folder,
  Clock,
  Trash2,
  ArrowRight,
} from "lucide-react";
import { useWorkspace } from "@/components/providers/workspace-context";
import { ACADEMIC_CATEGORIES } from "@/lib/constants";
import { formatBytes, isCodeExtension } from "@/lib/format";
import type { FileItem, FolderItem } from "@/types/academic";

function HighlightMatch({ text, query }: { text: string; query: string }) {
  if (!query.trim()) return <>{text}</>;
  const q = query.trim();
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-[#A78BFA]/30 text-[#F5F3FF] rounded px-0.5">
        {text.slice(idx, idx + q.length)}
      </mark>
      {text.slice(idx + q.length)}
    </>
  );
}

export function CommandSearch() {
  const router = useRouter();
  const { searchOpen, setSearchOpen } = useWorkspace();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("ALL");
  const [files, setFiles] = useState<FileItem[]>([]);
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [history, setHistory] = useState<Array<{ id: string; query: string }>>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!searchOpen) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set("q", query.trim());
        if (category !== "ALL") params.set("category", category);
        const res = await fetch(`/api/search?${params.toString()}`);
        if (res.ok && !cancelled) {
          const data = await res.json();
          setFiles(data.files || []);
          setFolders(data.folders || []);
          setHistory(data.history || []);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, category, searchOpen]);

  async function clearHistory() {
    await fetch("/api/search", { method: "DELETE" });
    setHistory([]);
  }

  function navigateTo(href: string) {
    if (query.trim().length >= 2) {
      fetch(
        `/api/search?q=${encodeURIComponent(query.trim())}&save=1`
      ).catch(() => {});
    }
    setSearchOpen(false);
    router.push(href);
  }

  if (!searchOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[85] flex items-start justify-center bg-black/70 backdrop-blur-sm pt-14 sm:pt-20 px-4"
      onClick={() => setSearchOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-2xl rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Bar */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--border-subtle)]">
          <Search className="w-4 h-4 text-[#A78BFA] shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search files, folders, subjects, practicals, tags, languages..."
            className="flex-1 bg-transparent text-sm text-[var(--text-main)] placeholder:text-[var(--text-secondary)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-main)] px-1.5 py-0.5"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={() => setSearchOpen(false)}
            className="p-1 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-main)]"
            aria-label="Close search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category filter pills */}
        <div className="flex items-center gap-1.5 px-4 py-2 border-b border-[var(--border-subtle)] overflow-x-auto bg-[var(--bg-secondary)]/50">
          <button
            type="button"
            onClick={() => setCategory("ALL")}
            className={`px-2.5 py-1 rounded-md text-xs whitespace-nowrap transition-colors ${
              category === "ALL"
                ? "bg-[#A78BFA]/20 text-[#A78BFA] font-medium"
                : "text-[var(--text-secondary)] hover:text-[var(--text-main)]"
            }`}
          >
            All
          </button>
          {ACADEMIC_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`px-2.5 py-1 rounded-md text-xs whitespace-nowrap transition-colors ${
                category === cat.id
                  ? "bg-[#A78BFA]/20 text-[#A78BFA] font-medium"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-main)]"
              }`}
            >
              {cat.shortLabel}
            </button>
          ))}
        </div>

        {/* Results */}
        <div className="max-h-[60vh] overflow-y-auto p-3 space-y-4">
          {!query && history.length > 0 && (
            <div>
              <div className="flex items-center justify-between px-2 mb-1.5">
                <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
                  Recent Searches
                </span>
                <button
                  type="button"
                  onClick={clearHistory}
                  className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)] hover:text-[#EF4444]"
                >
                  <Trash2 className="w-3 h-3" />
                  Clear
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 px-2">
                {history.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => setQuery(h.query)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:border-[#A78BFA]/40"
                  >
                    <Clock className="w-3 h-3" />
                    {h.query}
                  </button>
                ))}
              </div>
            </div>
          )}

          {loading && (
            <div className="px-3 py-6 text-center text-xs text-[var(--text-secondary)]">
              Searching academic library...
            </div>
          )}

          {!loading && folders.length > 0 && (
            <div>
              <div className="px-2 mb-1.5 text-[11px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
                Folders ({folders.length})
              </div>
              <div className="space-y-1">
                {folders.map((folder) => (
                  <button
                    key={folder.id}
                    type="button"
                    onClick={() => navigateTo(`/dashboard/folders/${folder.id}`)}
                    className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl hover:bg-white/[0.05] text-left transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Folder className="w-4 h-4 text-[#A78BFA] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--text-main)] truncate">
                          <HighlightMatch text={folder.name} query={query} />
                        </p>
                        <p className="text-xs text-[var(--text-secondary)] truncate">
                          {[folder.semester, folder.subject]
                            .filter(Boolean)
                            .join(" · ") || "Folder"}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {!loading && files.length > 0 && (
            <div>
              <div className="px-2 mb-1.5 text-[11px] font-medium uppercase tracking-wider text-[var(--text-secondary)]">
                {query ? `Matching Files (${files.length})` : "Recently Updated Files"}
              </div>
              <div className="space-y-1">
                {files.map((file) => (
                  <button
                    key={file.id}
                    type="button"
                    onClick={() => navigateTo(`/dashboard/files/${file.id}`)}
                    className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl hover:bg-white/[0.05] text-left transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {isCodeExtension(file.extension) ? (
                        <FileCode2 className="w-4 h-4 text-[#A78BFA] shrink-0" />
                      ) : (
                        <FileText className="w-4 h-4 text-[#9695A8] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--text-main)] truncate">
                          <HighlightMatch text={file.name} query={query} />
                        </p>
                        <p className="text-xs text-[var(--text-secondary)] truncate">
                          {[
                            file.subject,
                            file.practicalNumber
                              ? `Practical ${file.practicalNumber}`
                              : null,
                            file.assignmentNumber
                              ? `Assignment ${file.assignmentNumber}`
                              : null,
                            file.programmingLanguage,
                            formatBytes(file.sizeBytes),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] font-mono uppercase px-2 py-0.5 rounded bg-white/[0.05] text-[var(--text-secondary)] shrink-0">
                      .{file.extension}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {!loading && query && files.length === 0 && folders.length === 0 && (
            <div className="py-10 text-center">
              <p className="text-sm text-[var(--text-main)]">
                No matches for &ldquo;{query}&rdquo;
              </p>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                Try searching by subject, file extension, practical number, or tag.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
