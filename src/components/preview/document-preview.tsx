"use client";

import React, { useEffect, useState } from "react";
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  Minimize2,
  Download,
  FileArchive,
  FileText,
  Folder,
  File,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { CodeViewer } from "@/components/preview/code-viewer";
import {
  formatBytes,
  isArchiveExtension,
  isCodeExtension,
  isImageExtension,
  isPdfExtension,
  isTextExtension,
} from "@/lib/format";
import type { FileItem } from "@/types/academic";

interface ArchiveEntry {
  name: string;
  dir: boolean;
  size: number;
}

export function DocumentPreview({ file }: { file: FileItem }) {
  const ext = file.extension.toLowerCase();
  const [textContent, setTextContent] = useState<string | null>(null);
  const [archiveEntries, setArchiveEntries] = useState<ArchiveEntry[] | null>(
    null
  );
  const [archiveTotal, setArchiveTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Image & PDF controls
  const [zoom, setZoom] = useState(100);
  const [pdfPage, setPdfPage] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadPreview() {
      setError(null);
      if (isCodeExtension(ext) || isTextExtension(ext)) {
        setLoading(true);
        try {
          const res = await fetch(`/api/files/${file.id}/content`);
          if (!res.ok) throw new Error("Unable to load file contents.");
          const txt = await res.text();
          if (!cancelled) setTextContent(txt);
        } catch (err) {
          if (!cancelled) setError((err as Error).message);
        } finally {
          if (!cancelled) setLoading(false);
        }
      } else if (ext === "zip") {
        setLoading(true);
        try {
          const res = await fetch(`/api/files/${file.id}/content?archiveInfo=1`);
          if (!res.ok) throw new Error("Unable to inspect archive contents.");
          const data = await res.json();
          if (!cancelled) {
            setArchiveEntries(data.entries || []);
            setArchiveTotal(data.totalEntries || 0);
          }
        } catch (err) {
          if (!cancelled) setError((err as Error).message);
        } finally {
          if (!cancelled) setLoading(false);
        }
      }
    }

    const timer = setTimeout(() => {
      void loadPreview();
    }, 0);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [file.id, ext]);

  if (loading) {
    return (
      <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-12 text-center text-xs text-[var(--text-secondary)]">
        Loading preview...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl bg-[var(--bg-card)] border border-[#EF4444]/30 p-8 text-center">
        <p className="text-sm text-[#EF4444]">{error}</p>
        <a
          href={`/api/files/${file.id}/download`}
          className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#8B5CF6] text-white text-xs font-medium"
        >
          <Download className="w-3.5 h-3.5" />
          Download Original File
        </a>
      </div>
    );
  }

  // 1. Programming Code
  if (isCodeExtension(ext) && textContent !== null) {
    return (
      <CodeViewer
        fileId={file.id}
        fileName={file.name}
        extension={file.extension}
        language={file.programmingLanguage}
        code={textContent}
      />
    );
  }

  // 2. Plain Text Document
  if (isTextExtension(ext) && textContent !== null) {
    return (
      <div
        className={`rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] overflow-hidden flex flex-col ${
          fullscreen ? "fixed inset-4 z-[90]" : ""
        }`}
      >
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
          <span className="text-xs font-medium inline-flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#22C55E]" />
            Text Preview · {textContent.split("\n").length} lines
          </span>
          <div className="flex items-center gap-1.5">
            <a
              href={`/api/files/${file.id}/download`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] text-xs"
            >
              <Download className="w-3.5 h-3.5" />
              Download
            </a>
            <button
              type="button"
              onClick={() => setFullscreen((f) => !f)}
              className="p-1.5 rounded-lg border border-[var(--border-subtle)]"
            >
              {fullscreen ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>
        <pre
          className={`p-5 text-xs sm:text-sm font-mono leading-relaxed overflow-auto whitespace-pre-wrap text-[var(--text-main)] ${
            fullscreen ? "flex-1" : "max-h-[65vh]"
          }`}
        >
          {textContent}
        </pre>
      </div>
    );
  }

  // 3. PDF Viewer
  if (isPdfExtension(ext)) {
    const pdfSrc = `/api/files/${file.id}/content#page=${pdfPage}&zoom=${zoom}`;
    return (
      <div
        className={`rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] overflow-hidden flex flex-col ${
          fullscreen ? "fixed inset-4 z-[90]" : ""
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-medium">PDF Document</span>
            <div className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-1.5 py-0.5">
              <button
                type="button"
                onClick={() => setPdfPage((p) => Math.max(1, p - 1))}
                className="p-0.5 hover:text-[#A78BFA]"
                aria-label="Previous page"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="px-1 font-mono text-[11px]">Page {pdfPage}</span>
              <button
                type="button"
                onClick={() => setPdfPage((p) => p + 1)}
                className="p-0.5 hover:text-[#A78BFA]"
                aria-label="Next page"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(50, z - 25))}
              className="p-1.5 rounded-lg border border-[var(--border-subtle)]"
              title="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono w-10 text-center">
              {zoom}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(200, z + 25))}
              className="p-1.5 rounded-lg border border-[var(--border-subtle)]"
              title="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <a
              href={`/api/files/${file.id}/download`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] text-xs"
            >
              <Download className="w-3.5 h-3.5" />
              Download
            </a>
            <button
              type="button"
              onClick={() => setFullscreen((f) => !f)}
              className="p-1.5 rounded-lg border border-[var(--border-subtle)]"
              title="Toggle fullscreen"
            >
              {fullscreen ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>
        <iframe
          key={`${pdfPage}-${zoom}`}
          src={pdfSrc}
          title={file.name}
          className={`w-full bg-[#080D0A] ${
            fullscreen ? "flex-1" : "h-[70vh]"
          }`}
        />
      </div>
    );
  }

  // 4. Image Viewer
  if (isImageExtension(ext)) {
    return (
      <div
        className={`rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] overflow-hidden flex flex-col ${
          fullscreen ? "fixed inset-4 z-[90]" : ""
        }`}
      >
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
          <span className="text-xs font-medium">Image Preview</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(25, z - 25))}
              className="p-1.5 rounded-lg border border-[var(--border-subtle)]"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono w-10 text-center">
              {zoom}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(300, z + 25))}
              className="p-1.5 rounded-lg border border-[var(--border-subtle)]"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(100)}
              className="p-1.5 rounded-lg border border-[var(--border-subtle)]"
              title="Reset zoom"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <a
              href={`/api/files/${file.id}/download`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] text-xs"
            >
              <Download className="w-3.5 h-3.5" />
              Download
            </a>
            <button
              type="button"
              onClick={() => setFullscreen((f) => !f)}
              className="p-1.5 rounded-lg border border-[var(--border-subtle)]"
            >
              {fullscreen ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>
        <div
          className={`overflow-auto bg-[#080D0A] flex items-center justify-center p-6 ${
            fullscreen ? "flex-1" : "min-h-[420px] max-h-[70vh]"
          }`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/api/files/${file.id}/content`}
            alt={file.name}
            style={{ width: `${zoom}%`, maxWidth: "none" }}
            className="rounded-lg object-contain transition-all"
          />
        </div>
      </div>
    );
  }

  // 5. ZIP / RAR Archive Viewer
  if (isArchiveExtension(ext)) {
    return (
      <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#F59E0B]/15 border border-[#F59E0B]/30 flex items-center justify-center text-[#F59E0B]">
              <FileArchive className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold">
                {ext.toUpperCase()} Archive Inspector
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                {ext === "zip"
                  ? `${archiveTotal} item(s) inside archive · ${formatBytes(file.sizeBytes)}`
                  : `Compressed RAR archive · ${formatBytes(file.sizeBytes)}`}
              </p>
            </div>
          </div>
          <a
            href={`/api/files/${file.id}/download`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-medium"
          >
            <Download className="w-3.5 h-3.5" />
            Download Archive
          </a>
        </div>

        {archiveEntries && archiveEntries.length > 0 ? (
          <div className="max-h-96 overflow-y-auto divide-y divide-[var(--border-subtle)]">
            {archiveEntries.map((entry, idx) => (
              <div
                key={`${entry.name}-${idx}`}
                className="flex items-center justify-between px-5 py-2.5 text-xs"
              >
                <span className="inline-flex items-center gap-2 font-mono truncate">
                  {entry.dir ? (
                    <Folder className="w-3.5 h-3.5 text-[#A78BFA] shrink-0" />
                  ) : (
                    <File className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
                  )}
                  <span className="truncate">{entry.name}</span>
                </span>
                {!entry.dir && (
                  <span className="text-[var(--text-secondary)] shrink-0 ml-4">
                    {formatBytes(entry.size)}
                  </span>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="p-8 text-center text-xs text-[var(--text-secondary)]">
            {ext === "rar"
              ? "RAR archive contents cannot be expanded in-browser. Download the archive to extract locally."
              : "Archive is empty."}
          </div>
        )}
      </div>
    );
  }

  // 6. Office Documents (.doc, .docx, .ppt, .pptx) & Fallback
  return (
    <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-10 text-center space-y-3">
      <div className="w-14 h-14 rounded-2xl bg-[#A78BFA]/12 border border-[#A78BFA]/25 flex items-center justify-center text-[#A78BFA] mx-auto">
        <FileText className="w-7 h-7" />
      </div>
      <h3 className="text-base font-semibold text-[var(--text-main)]">
        {file.name}
      </h3>
      <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto leading-relaxed">
        .{ext.toUpperCase()} Office documents are stored securely in your
        private vault. Download the file to open it in Microsoft Office or
        LibreOffice.
      </p>
      <div className="pt-2">
        <a
          href={`/api/files/${file.id}/download`}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-medium"
        >
          <Download className="w-4 h-4" />
          Download File ({formatBytes(file.sizeBytes)})
        </a>
      </div>
    </div>
  );
}
