"use client";

import React, { useState } from "react";
import { FolderPlus, X } from "lucide-react";
import { useWorkspace } from "@/components/providers/workspace-context";
import { useToast } from "@/components/providers/toast-provider";
import {
  ACADEMIC_CATEGORIES,
  ACADEMIC_YEARS,
  SEMESTERS,
} from "@/lib/constants";

const FOLDER_COLORS = [
  "#A78BFA",
  "#8B5CF6",
  "#38BDF8",
  "#22C55E",
  "#F59E0B",
  "#EC4899",
];

export function CreateFolderModal() {
  const { user, folderModalState, closeCreateFolder, triggerRefresh } =
    useWorkspace();
  const { toast } = useToast();

  const [name, setName] = useState("");
  const [category, setCategory] = useState(
    folderModalState.category || "OTHER_RESOURCES"
  );
  const [subject, setSubject] = useState("");
  const [semester, setSemester] = useState(user.semester || "Semester 3");
  const [academicYear, setAcademicYear] = useState(
    user.academicYear || "Second Year"
  );
  const [practicalNumber, setPracticalNumber] = useState("");
  const [assignmentNumber, setAssignmentNumber] = useState("");
  const [color, setColor] = useState("#A78BFA");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!folderModalState.open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/folders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          parentId: folderModalState.parentId,
          category: folderModalState.category || category,
          subject: subject || null,
          semester: semester || null,
          academicYear: academicYear || null,
          practicalNumber: practicalNumber || null,
          assignmentNumber: assignmentNumber || null,
          color,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create folder.");
        setLoading(false);
        return;
      }

      toast({
        title: "Folder created",
        description: `"${data.folder.name}" added to your academic tree.`,
        type: "success",
      });
      setName("");
      setSubject("");
      setPracticalNumber("");
      setAssignmentNumber("");
      setLoading(false);
      closeCreateFolder();
      triggerRefresh();
    } catch {
      setError("Network error creating folder.");
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#A78BFA]/15 border border-[#A78BFA]/30 flex items-center justify-center text-[#A78BFA]">
              <FolderPlus className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[var(--text-main)]">
                Create Folder
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Organize subjects, practicals, or semesters
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeCreateFolder}
            className="p-1 text-[var(--text-secondary)] hover:text-[var(--text-main)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="mb-3 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 px-3 py-2 text-xs text-[#EF4444]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1">
              Folder Name
            </label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Data Structures"
              className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                Category
              </label>
              <select
                value={folderModalState.category || category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-2.5 py-2 text-xs"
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
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Optional"
                className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-2.5 py-2 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                Academic Year
              </label>
              <select
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-2.5 py-2 text-xs"
              >
                <option value="">None</option>
                {ACADEMIC_YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                Semester
              </label>
              <select
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-2.5 py-2 text-xs"
              >
                <option value="">None</option>
                {SEMESTERS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                Practical #
              </label>
              <input
                type="text"
                value={practicalNumber}
                onChange={(e) => setPracticalNumber(e.target.value)}
                placeholder="Optional"
                className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-2.5 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1">
                Assignment #
              </label>
              <input
                type="text"
                value={assignmentNumber}
                onChange={(e) => setAssignmentNumber(e.target.value)}
                placeholder="Optional"
                className="w-full rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-2.5 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1.5">
              Accent Color
            </label>
            <div className="flex items-center gap-2">
              {FOLDER_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`w-6 h-6 rounded-full transition-transform ${
                    color === c ? "scale-110 ring-2 ring-white/60" : "opacity-75"
                  }`}
                  style={{ backgroundColor: c }}
                  aria-label={`Select color ${c}`}
                />
              ))}
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={closeCreateFolder}
              className="px-4 py-2 rounded-lg text-xs font-medium border border-[var(--border-subtle)] text-[var(--text-secondary)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#E8BD55] to-[#F5D98B] hover:opacity-95 text-[#080D0A] disabled:opacity-50"
            >
              {loading ? "Creating..." : "Create Folder"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
