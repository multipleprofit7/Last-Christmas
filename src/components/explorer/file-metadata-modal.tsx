"use client";

import React, { useState } from "react";
import { X, Save, Copy, Upload, Check } from "lucide-react";
import {
  ACADEMIC_CATEGORIES,
  ACADEMIC_YEARS,
  PROGRAMMING_LANGUAGES,
  SEMESTERS,
} from "@/lib/constants";
import { useToast } from "@/components/providers/toast-provider";
import type { FileItem } from "@/types/academic";

export function FileMetadataModal({
  file,
  open,
  onClose,
  onSaved,
}: {
  file: FileItem | null;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  if (!open || !file) return null;
  return (
    <FileMetadataModalInner
      key={file.id}
      file={file}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}

function FileMetadataModalInner({
  file,
  onClose,
  onSaved,
}: {
  file: FileItem;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const [autoSaveState, setAutoSaveState] = useState<
    "idle" | "saving" | "saved"
  >("idle");

  const [form, setForm] = useState({
    name: file.name,
    category: file.category || "OTHER_RESOURCES",
    subject: file.subject || "",
    labSubject: file.labSubject || "",
    semester: file.semester || "",
    academicYear: file.academicYear || "",
    college: file.college || "",
    department: file.department || "",
    practicalNumber: file.practicalNumber || "",
    assignmentNumber: file.assignmentNumber || "",
    experimentTitle: file.experimentTitle || "",
    programmingLanguage: file.programmingLanguage || "",
    description: file.description || "",
    tags: (file.tags || []).map((t) => t.name).join(", "),
  });

  async function saveChanges(silent = false) {
    if (silent) setAutoSaveState("saving");
    else setSaving(true);

    try {
      const tagsArray = form.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      const res = await fetch(`/api/files/${file.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          category: form.category,
          subject: form.subject || null,
          labSubject: form.labSubject || null,
          semester: form.semester || null,
          academicYear: form.academicYear || null,
          college: form.college || null,
          department: form.department || null,
          practicalNumber: form.practicalNumber || null,
          assignmentNumber: form.assignmentNumber || null,
          experimentTitle: form.experimentTitle || null,
          programmingLanguage: form.programmingLanguage || null,
          description: form.description || null,
          tags: tagsArray,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (!silent) {
          toast({ title: "Save failed", description: data.error, type: "error" });
        }
        return;
      }

      if (silent) {
        setAutoSaveState("saved");
        onSaved();
      } else {
        toast({
          title: "Metadata updated",
          description: `Saved changes to "${data.file.name}"`,
          type: "success",
        });
        onSaved();
        onClose();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleCopyMetadata() {
    const summary = [
      `File: ${form.name}`,
      `Category: ${form.category}`,
      form.subject ? `Subject: ${form.subject}` : null,
      form.semester ? `Semester: ${form.semester}` : null,
      form.academicYear ? `Academic Year: ${form.academicYear}` : null,
      form.practicalNumber ? `Practical #: ${form.practicalNumber}` : null,
      form.assignmentNumber ? `Assignment #: ${form.assignmentNumber}` : null,
      form.experimentTitle ? `Experiment: ${form.experimentTitle}` : null,
      form.programmingLanguage ? `Language: ${form.programmingLanguage}` : null,
      form.tags ? `Tags: ${form.tags}` : null,
      `SHA-256: ${file.checksumSha256}`,
    ]
      .filter(Boolean)
      .join("\n");

    await navigator.clipboard.writeText(summary);
    toast({ title: "Metadata copied to clipboard", type: "success" });
  }

  async function handleVersionUpload(e: React.ChangeEvent<HTMLInputElement>) {
    if (!e.target.files?.[0]) return;
    const newFile = e.target.files[0];
    const fd = new FormData();
    fd.append("file", newFile);
    fd.append("replaceFileId", file.id);

    const res = await fetch("/api/files/upload", { method: "POST", body: fd });
    const data = await res.json();
    if (res.ok) {
      toast({
        title: `Uploaded v${data.file.version}`,
        description: "New file version recorded in version history.",
        type: "success",
      });
      onSaved();
    } else {
      toast({
        title: "Version upload failed",
        description: data.error,
        type: "error",
      });
    }
    e.target.value = "";
  }

  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-2xl max-h-[90vh] rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-main)]">
              Edit File &amp; Academic Metadata
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5 flex items-center gap-2">
              <span>Version v{file.version}</span>
              {autoSaveState === "saving" && <span>· Saving...</span>}
              {autoSaveState === "saved" && (
                <span className="text-[#22C55E] inline-flex items-center gap-1">
                  · <Check className="w-3 h-3" /> Auto-saved
                </span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyMetadata}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-main)]"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy Metadata
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-main)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div
          className="flex-1 overflow-y-auto p-5 space-y-4"
          onBlur={() => saveChanges(true)}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                File Name
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                Category
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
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
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                Lab Subject
              </label>
              <input
                type="text"
                value={form.labSubject}
                onChange={(e) =>
                  setForm({ ...form, labSubject: e.target.value })
                }
                className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                Semester
              </label>
              <select
                value={form.semester}
                onChange={(e) => setForm({ ...form, semester: e.target.value })}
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
                value={form.academicYear}
                onChange={(e) =>
                  setForm({ ...form, academicYear: e.target.value })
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
                value={form.practicalNumber}
                onChange={(e) =>
                  setForm({ ...form, practicalNumber: e.target.value })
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
                value={form.assignmentNumber}
                onChange={(e) =>
                  setForm({ ...form, assignmentNumber: e.target.value })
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
                value={form.experimentTitle}
                onChange={(e) =>
                  setForm({ ...form, experimentTitle: e.target.value })
                }
                className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                Programming Language
              </label>
              <select
                value={form.programmingLanguage}
                onChange={(e) =>
                  setForm({ ...form, programmingLanguage: e.target.value })
                }
                className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-3 py-2 text-xs"
              >
                <option value="">None</option>
                {PROGRAMMING_LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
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
              value={form.tags}
              onChange={(e) => setForm({ ...form, tags: e.target.value })}
              className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">
              Description
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-3 py-2 text-xs"
            />
          </div>

          <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] hover:border-[#A78BFA]/40 text-xs cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-[#A78BFA]" />
              <span>Upload New Version</span>
              <input
                type="file"
                className="hidden"
                onChange={handleVersionUpload}
              />
            </label>
            <span className="text-[11px] text-[var(--text-secondary)] font-mono">
              SHA-256: {file.checksumSha256.slice(0, 16)}...
            </span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)]"
          >
            Close
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => saveChanges(false)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[#8B5CF6] hover:bg-[#7C3AED] text-white disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}
