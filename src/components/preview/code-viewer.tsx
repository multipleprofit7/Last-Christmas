"use client";

import React, { useMemo, useState } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { oneDark } from "@codemirror/theme-one-dark";
import { python } from "@codemirror/lang-python";
import { cpp } from "@codemirror/lang-cpp";
import { java } from "@codemirror/lang-java";
import { javascript } from "@codemirror/lang-javascript";
import { html } from "@codemirror/lang-html";
import { css } from "@codemirror/lang-css";
import { sql } from "@codemirror/lang-sql";
import { search, openSearchPanel } from "@codemirror/search";
import type { EditorView } from "@codemirror/view";
import {
  Copy,
  Check,
  Download,
  Maximize2,
  Minimize2,
  Search,
  Lock,
} from "lucide-react";
import { useToast } from "@/components/providers/toast-provider";

interface CodeViewerProps {
  fileId: string;
  fileName: string;
  extension: string;
  language: string | null;
  code: string;
}

export function CodeViewer({
  fileId,
  fileName,
  extension,
  language,
  code,
}: CodeViewerProps) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [editorView, setEditorView] = useState<EditorView | null>(null);
  const [notebookRaw, setNotebookRaw] = useState(false);

  const ext = extension.toLowerCase();

  const extensions = useMemo(() => {
    const list = [search({ top: true })];
    if (ext === "py") list.push(python());
    else if (ext === "c" || ext === "cpp") list.push(cpp());
    else if (ext === "java") list.push(java());
    else if (ext === "js") list.push(javascript({ jsx: true }));
    else if (ext === "html") list.push(html());
    else if (ext === "css") list.push(css());
    else if (ext === "sql") list.push(sql());
    else if (ext === "ipynb") list.push(javascript());
    return list;
  }, [ext]);

  const notebookCells = useMemo(() => {
    if (ext !== "ipynb") return null;
    try {
      const parsed = JSON.parse(code) as {
        cells?: Array<{
          cell_type?: string;
          source?: string[] | string;
        }>;
      };
      if (!Array.isArray(parsed.cells)) return null;
      return parsed.cells.map((cell, idx) => ({
        id: idx,
        type: cell.cell_type || "code",
        text: Array.isArray(cell.source)
          ? cell.source.join("")
          : String(cell.source || ""),
      }));
    } catch {
      return null;
    }
  }, [code, ext]);

  async function handleCopy() {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    toast({ title: "Code copied to clipboard", type: "success" });
    setTimeout(() => setCopied(false), 2000);
  }

  function handleTriggerSearch() {
    if (editorView) {
      openSearchPanel(editorView);
    }
  }

  const lineCount = code.split("\n").length;

  return (
    <div
      className={`rounded-2xl bg-[#0C1412] border border-[var(--border-subtle)] overflow-hidden flex flex-col ${
        fullscreen ? "fixed inset-4 z-[90] shadow-2xl" : ""
      }`}
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[#101A17]">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="text-xs font-mono font-medium text-[#F4F7F5] truncate">
            {fileName}
          </span>
          <span className="text-[11px] px-2 py-0.5 rounded-md bg-[#E5C158]/15 text-[#E5C158] font-medium">
            {language || `.${ext.toUpperCase()}`}
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-[#9695A8]">
            <Lock className="w-3 h-3 text-[#22C55E]" />
            Read-only · {lineCount} lines
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {ext === "ipynb" && notebookCells && (
            <button
              type="button"
              onClick={() => setNotebookRaw((v) => !v)}
              className="px-2.5 py-1.5 rounded-lg border border-white/[0.08] text-xs text-[#9695A8] hover:text-[#F5F3FF]"
            >
              {notebookRaw ? "Cell View" : "Raw JSON"}
            </button>
          )}
          {(!notebookCells || notebookRaw) && (
            <button
              type="button"
              onClick={handleTriggerSearch}
              title="Find in code (Ctrl+F)"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/[0.08] text-xs text-[#9695A8] hover:text-[#F5F3FF]"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Find</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/[0.08] text-xs text-[#9695A8] hover:text-[#F5F3FF]"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-[#22C55E]" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>{copied ? "Copied" : "Copy"}</span>
          </button>
          <a
            href={`/api/files/${fileId}/download`}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/[0.08] text-xs text-[#9695A8] hover:text-[#F5F3FF]"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Download</span>
          </a>
          <button
            type="button"
            onClick={() => setFullscreen((f) => !f)}
            title={fullscreen ? "Exit fullscreen" : "Fullscreen"}
            className="p-1.5 rounded-lg border border-white/[0.08] text-[#9695A8] hover:text-[#F5F3FF]"
          >
            {fullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Viewer Surface */}
      <div
        className={`overflow-auto ${
          fullscreen ? "flex-1" : "max-h-[68vh]"
        }`}
      >
        {ext === "ipynb" && notebookCells && !notebookRaw ? (
          <div className="p-4 space-y-3 bg-[#09090F]">
            {notebookCells.map((cell) => (
              <div
                key={cell.id}
                className="rounded-xl border border-white/[0.07] bg-[#161622] overflow-hidden"
              >
                <div className="px-3 py-1.5 border-b border-white/[0.06] text-[10px] font-mono uppercase tracking-wider text-[#9695A8]">
                  In [{cell.id + 1}] · {cell.type}
                </div>
                <pre className="p-3.5 text-xs font-mono text-[#F5F3FF] overflow-x-auto whitespace-pre-wrap">
                  {cell.text}
                </pre>
              </div>
            ))}
          </div>
        ) : (
          <CodeMirror
            value={code}
            theme={oneDark}
            extensions={extensions}
            editable={false}
            readOnly={true}
            onCreateEditor={(view) => setEditorView(view)}
            basicSetup={{
              lineNumbers: true,
              foldGutter: true,
              highlightActiveLine: false,
              searchKeymap: true,
            }}
            className="text-xs sm:text-[13px]"
          />
        )}
      </div>
    </div>
  );
}
