"use client";

import React, { useEffect, useState } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { oneDark } from "@codemirror/theme-one-dark";
import { python } from "@codemirror/lang-python";
import { cpp } from "@codemirror/lang-cpp";
import { java } from "@codemirror/lang-java";
import { javascript } from "@codemirror/lang-javascript";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { sql } from "@codemirror/lang-sql";
import {
  Code2,
  Copy,
  Check,
  Download,
  ChevronUp,
  ChevronDown,
  Clock,
  User,
  Edit3,
  Trash2,
  Maximize2,
  ExternalLink,
} from "lucide-react";
import Link from "next/link";
import { DocumentPreview } from "@/components/preview/document-preview";
import { useToast } from "@/components/providers/toast-provider";
import {
  formatBytes,
  formatDateTime,
  isCodeExtension,
  isTextExtension,
} from "@/lib/format";
import type { FileItem } from "@/types/academic";

function getBadgeColors(ext: string, lang?: string | null) {
  const key = (lang || ext).toLowerCase();
  if (key.includes("c++") || key === "cpp")
    return "bg-[#451A2B] text-[#FDA4AF] border-[#881337]/50";
  if (key === "c")
    return "bg-[#1E293B] text-[#93C5FD] border-[#3B82F6]/40";
  if (key.includes("python") || key === "py")
    return "bg-[#172554] text-[#60A5FA] border-[#2563EB]/40";
  if (key.includes("java") && !key.includes("script"))
    return "bg-[#431407] text-[#FDBA74] border-[#9A3412]/50";
  if (key.includes("javascript") || key === "js")
    return "bg-[#422006] text-[#FDE047] border-[#854D0E]/50";
  if (key === "pdf")
    return "bg-[#450A0A] text-[#FCA5A5] border-[#991B1B]/50";
  return "bg-[#1E293B] text-[#CBD5E1] border-[#334155]";
}

export function SnippetCard({
  file,
  defaultExpanded = false,
  canEdit = false,
  onEdit,
  onDelete,
  onOpenFullPreview,
}: {
  file: FileItem;
  defaultExpanded?: boolean;
  canEdit?: boolean;
  onEdit: (file: FileItem) => void;
  onDelete: (file: FileItem) => void;
  onOpenFullPreview: (file: FileItem) => void;
}) {
  const { toast } = useToast();
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [codeContent, setCodeContent] = useState<string | null>(null);
  const [loadingCode, setLoadingCode] = useState(false);
  const [copied, setCopied] = useState(false);

  const ext = file.extension.toLowerCase();
  const isTextOrCode = isCodeExtension(ext) || isTextExtension(ext);

  useEffect(() => {
    if (!expanded || !isTextOrCode || codeContent !== null) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      setLoadingCode(true);
      fetch(`/api/files/${file.id}/content`)
        .then((r) => (r.ok ? r.text() : ""))
        .then((txt) => {
          if (!cancelled) setCodeContent(txt);
        })
        .finally(() => {
          if (!cancelled) setLoadingCode(false);
        });
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [expanded, isTextOrCode, codeContent, file.id]);

  const cmExtensions = React.useMemo(() => {
    if (ext === "py") return [python()];
    if (ext === "c" || ext === "cpp") return [cpp()];
    if (ext === "java") return [java()];
    if (ext === "js" || ext === "ipynb") return [javascript({ jsx: true })];
    if (ext === "html") return [html()];
    if (ext === "css") return [css()];
    if (ext === "sql") return [sql()];
    return [];
  }, [ext]);

  async function handleCopy() {
    let text = codeContent;
    if (text === null) {
      const res = await fetch(`/api/files/${file.id}/content`);
      if (!res.ok) {
        toast({ title: "Could not copy code", type: "error" });
        return;
      }
      text = await res.text();
      setCodeContent(text);
    }
    await navigator.clipboard.writeText(text);
    setCopied(true);
    toast({ title: `Copied ${file.name}`, type: "success" });
    setTimeout(() => setCopied(false), 1800);
  }

  const displayLabel = file.programmingLanguage || ext.toUpperCase();
  const titleText = file.experimentTitle || file.name;

  return (
    <div className="rounded-xl bg-[#111622] border border-[#263042] overflow-hidden shadow-sm">
      {/* Header Row */}
      <div className="px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border ${getBadgeColors(
                ext,
                file.programmingLanguage
              )}`}
            >
              {displayLabel}
            </span>
            {file.experimentTitle && (
              <span className="text-[11px] font-mono text-[#94A3B8]">
                {file.name}
              </span>
            )}
          </div>

          <h3 className="text-base font-semibold text-[#F8FAFC] truncate">
            {titleText}
          </h3>

          <div className="flex flex-wrap items-center gap-3 text-xs text-[#94A3B8]">
            <span className="inline-flex items-center gap-1">
              <User className="w-3.5 h-3.5" />
              {file.subject || "Academic Vault"}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {formatDateTime(file.updatedAt)}
            </span>
            <span>{formatBytes(file.sizeBytes)}</span>
          </div>
        </div>

        {/* Right Header Buttons */}
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {canEdit && (
            <>
              <button
                type="button"
                onClick={() => onEdit(file)}
                title="Edit / Rename"
                className="p-2 rounded-lg bg-[#1A2332] hover:bg-[#232F42] border border-[#263042] text-[#94A3B8] hover:text-[#F8FAFC]"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDelete(file)}
                title="Delete"
                className="p-2 rounded-lg bg-[#1A2332] hover:bg-[#450A0A]/60 border border-[#263042] text-[#94A3B8] hover:text-[#FCA5A5]"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}

          <a
            href={`/api/files/${file.id}/download`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A2332] hover:bg-[#232F42] border border-[#263042] text-xs font-medium text-[#E2E8F0] transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Download
          </a>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A2332] hover:bg-[#232F42] border border-[#263042] text-xs font-medium text-[#E2E8F0] transition-colors"
          >
            <Code2 className="w-3.5 h-3.5 text-[#3B82F6]" />
            <span>{expanded ? "Hide" : "Show"}</span>
            {expanded ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Expanded Code / Document Body */}
      {expanded && (
        <div className="border-t border-[#263042] bg-[#0D1117]">
          {isTextOrCode ? (
            <>
              {/* Inner Code Bar matching screenshot */}
              <div className="px-4 py-2.5 border-b border-[#1E293B] flex flex-wrap items-center justify-between gap-2 bg-[#0F1520]">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#1E293B] border border-[#3B82F6]/35 text-xs font-medium text-[#60A5FA]">
                  <Code2 className="w-3.5 h-3.5" />
                  Main Code
                </span>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-[#94A3B8] mr-1">
                    {ext}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#1A2332] hover:bg-[#232F42] border border-[#263042] text-xs text-[#E2E8F0]"
                  >
                    {copied ? (
                      <Check className="w-3.5 h-3.5 text-[#22C55E]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copied ? "Copied" : "Copy"}
                  </button>
                  <a
                    href={`/api/files/${file.id}/download`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#1A2332] hover:bg-[#232F42] border border-[#263042] text-xs text-[#E2E8F0]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </a>
                  <button
                    type="button"
                    onClick={() => onOpenFullPreview(file)}
                    title="Fullscreen / Search in code"
                    className="p-1.5 rounded-lg bg-[#1A2332] hover:bg-[#232F42] border border-[#263042] text-[#94A3B8] hover:text-[#F8FAFC]"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* CodeMirror Syntax Highlighted Body */}
              <div className="max-h-[460px] overflow-auto">
                {loadingCode ? (
                  <div className="p-6 text-xs text-[#94A3B8]">
                    Loading code...
                  </div>
                ) : (
                  <CodeMirror
                    value={codeContent ?? ""}
                    theme={oneDark}
                    extensions={cmExtensions}
                    editable={false}
                    readOnly={true}
                    basicSetup={{
                      lineNumbers: true,
                      foldGutter: true,
                      highlightActiveLine: false,
                    }}
                    className="text-xs sm:text-[13px]"
                  />
                )}
              </div>
            </>
          ) : (
            <div className="p-4">
              <div className="flex justify-end mb-2">
                <Link
                  href={`/dashboard/files/${file.id}`}
                  className="inline-flex items-center gap-1.5 text-xs text-[#3B82F6] hover:underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open Full File View
                </Link>
              </div>
              <DocumentPreview file={file} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
