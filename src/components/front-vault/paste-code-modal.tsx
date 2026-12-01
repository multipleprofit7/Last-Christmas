"use client";

import React, { useState } from "react";
import { Code2, X, Save } from "lucide-react";
import { useWorkspace } from "@/components/providers/workspace-context";
import { useToast } from "@/components/providers/toast-provider";
import { ACADEMIC_CATEGORIES } from "@/lib/constants";

export function PasteCodeModal({
  open,
  folderId,
  onClose,
  onSaved,
}: {
  open: boolean;
  folderId: string | null;
  onClose: () => void;
  onSaved: (fileId?: string) => void;
}) {
  const { triggerRefresh } = useWorkspace();
  const { toast } = useToast();

  const [fileName, setFileName] = useState("main.py");
  const [category, setCategory] = useState("PROGRAMMING_CODES");
  const [subject, setSubject] = useState("");
  const [practicalNumber, setPracticalNumber] = useState("");
  const [tags, setTags] = useState("");
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/files/create-text", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName,
          content,
          folderId,
          category,
          subject: subject || undefined,
          practicalNumber: practicalNumber || undefined,
          tags: tags || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save code.");
        setSaving(false);
        return;
      }

      toast({
        title: "Code saved to vault",
        description: `"${data.file?.name}" is ready to preview and copy.`,
        type: "success",
      });
      setContent("");
      setSaving(false);
      triggerRefresh();
      onSaved(data.file?.id);
      onClose();
    } catch {
      setError("Network error while saving code.");
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-2xl rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#E5C158]/15 border border-[#E5C158]/35 flex items-center justify-center text-[#E5C158]">
              <Code2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[var(--text-main)]">
                Paste &amp; Save Code Directly
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Create a code file (.py, .c, .cpp, .java, .js, .sql, .html,
                .css, .asm, .txt) in the current folder
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[var(--text-secondary)] hover:text-[var(--text-main)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5 overflow-y-auto">
          {error && (
            <div className="rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 px-3 py-2 text-xs text-[#EF4444]">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                File Name (with extension)
              </label>
              <input
                type="text"
                required
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                placeholder="avl_tree.cpp"
                className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#E5C158] focus:outline-none px-3 py-2 text-xs font-mono"
              />
            </div>

            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#E5C158] focus:outline-none px-3 py-2 text-xs"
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
                Subject (Optional)
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Data Structures"
                className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#E5C158] focus:outline-none px-3 py-2 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">
                  Practical #
                </label>
                <input
                  type="text"
                  value={practicalNumber}
                  onChange={(e) => setPracticalNumber(e.target.value)}
                  placeholder="3"
                  className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#E5C158] focus:outline-none px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">
                  Tags
                </label>
                <input
                  type="text"
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  placeholder="dsa, lab"
                  className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#E5C158] focus:outline-none px-3 py-2 text-xs"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">
              Source Code / Text
            </label>
            <textarea
              required
              rows={11}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="// Paste your code here..."
              className="w-full rounded-xl bg-[#060A09] border border-[var(--border-subtle)] focus:border-[#E5C158] focus:outline-none p-3.5 text-xs font-mono leading-relaxed"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs border border-[var(--border-subtle)] text-[var(--text-secondary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#E5C158] hover:bg-[#d4af37] text-[#060A09] disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? "Saving..." : "Save Code"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
