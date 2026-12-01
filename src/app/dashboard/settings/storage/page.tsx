"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  HardDrive,
  Trash2,
  Sparkles,
  FileWarning,
  Sliders,
} from "lucide-react";
import { useWorkspace } from "@/components/providers/workspace-context";
import { useToast } from "@/components/providers/toast-provider";
import { FileIcon } from "@/components/explorer/file-icon";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { formatBytes, formatDate } from "@/lib/format";

interface StorageData {
  capacityBytes: number;
  usedBytes: number;
  availableBytes: number;
  usagePercent: number;
  trashBytes: number;
  duplicateReclaimableBytes: number;
  byCategory: Array<{
    id: string;
    label: string;
    color: string;
    bytes: number;
    count: number;
    percentage: number;
  }>;
  largeFiles: Array<{
    id: string;
    name: string;
    extension: string;
    subject: string | null;
    sizeBytes: number;
    createdAt: string;
  }>;
  duplicateGroups: Array<{
    checksum: string;
    reclaimableBytes: number;
    files: Array<{ id: string; name: string; sizeBytes: number }>;
  }>;
}

const QUOTA_PRESETS = [
  { label: "256 MB", bytes: 256 * 1024 * 1024 },
  { label: "512 MB", bytes: 512 * 1024 * 1024 },
  { label: "1 GB", bytes: 1024 * 1024 * 1024 },
  { label: "2 GB", bytes: 2 * 1024 * 1024 * 1024 },
  { label: "5 GB", bytes: 5 * 1024 * 1024 * 1024 },
];

export default function StorageSettingsPage() {
  const { refreshTick, triggerRefresh } = useWorkspace();
  const { toast } = useToast();

  const [data, setData] = useState<StorageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [emptyTrashOpen, setEmptyTrashOpen] = useState(false);

  const loadStorage = useCallback(async () => {
    try {
      const res = await fetch("/api/storage");
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/storage")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d) setData(d);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshTick]);

  async function updateQuota(bytes: number) {
    const res = await fetch("/api/storage", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ storageQuotaBytes: bytes }),
    });
    if (res.ok) {
      toast({
        title: "Storage limit updated",
        description: `Capacity set to ${formatBytes(bytes)}`,
        type: "success",
      });
      triggerRefresh();
      loadStorage();
    } else {
      const err = await res.json();
      toast({ title: "Update failed", description: err.error, type: "error" });
    }
  }

  async function handleEmptyTrash() {
    const res = await fetch("/api/trash", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "emptyTrash" }),
    });
    if (res.ok) {
      toast({ title: "Trash emptied permanently", type: "info" });
      triggerRefresh();
      loadStorage();
    }
    setEmptyTrashOpen(false);
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">
            Storage Management
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            Monitor storage distribution, large files, duplicates, and capacity.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-1 text-xs">
          <Link
            href="/dashboard/settings"
            className="px-3.5 py-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-main)]"
          >
            Profile &amp; Preferences
          </Link>
          <Link
            href="/dashboard/settings/storage"
            className="px-3.5 py-1.5 rounded-lg bg-[#A78BFA]/20 text-[var(--text-main)] font-medium"
          >
            Storage Management
          </Link>
        </div>
      </div>

      {loading || !data ? (
        <div className="space-y-4">
          <Skeleton className="h-32 w-full rounded-2xl" />
          <Skeleton className="h-56 w-full rounded-2xl" />
        </div>
      ) : (
        <>
          {/* Capacity Overview Card */}
          <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-6 space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <p className="text-xs text-[var(--text-secondary)]">
                  Total Capacity
                </p>
                <p className="text-xl font-semibold mt-1">
                  {formatBytes(data.capacityBytes)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[var(--text-secondary)]">
                  Used Storage
                </p>
                <p className="text-xl font-semibold mt-1 text-[#A78BFA]">
                  {formatBytes(data.usedBytes)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[var(--text-secondary)]">
                  Available Storage
                </p>
                <p className="text-xl font-semibold mt-1 text-[#22C55E]">
                  {formatBytes(data.availableBytes)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[var(--text-secondary)]">
                  Usage Percentage
                </p>
                <p className="text-xl font-semibold mt-1">
                  {data.usagePercent}%
                </p>
              </div>
            </div>

            <div className="h-3 rounded-full bg-white/[0.06] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#A78BFA] transition-all"
                style={{ width: `${data.usagePercent}%` }}
              />
            </div>

            {/* Configurable Quota */}
            <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[var(--text-secondary)] inline-flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-[#A78BFA]" />
                Configurable Storage Limit:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {QUOTA_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => updateQuota(preset.bytes)}
                    className={`px-3 py-1 rounded-lg text-xs font-medium border transition-colors ${
                      data.capacityBytes === preset.bytes
                        ? "border-[#A78BFA] bg-[#A78BFA]/20 text-[var(--text-main)]"
                        : "border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-main)]"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Breakdown & Cleanup Suggestions */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-5 space-y-4">
              <h2 className="text-sm font-semibold inline-flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-[#A78BFA]" />
                Storage Consumed by Category
              </h2>

              <div className="space-y-3">
                {data.byCategory.map((cat) => (
                  <div key={cat.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium">
                        {cat.label}{" "}
                        <span className="text-[var(--text-secondary)] font-normal">
                          ({cat.count} files)
                        </span>
                      </span>
                      <span className="text-[var(--text-secondary)]">
                        {formatBytes(cat.bytes)} · {cat.percentage}%
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${cat.percentage}%`,
                          backgroundColor: cat.color,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-5 space-y-4">
              <h2 className="text-sm font-semibold inline-flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#A78BFA]" />
                Storage Cleanup Suggestions
              </h2>

              <div className="space-y-3">
                <div className="rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium">Trash Bin</span>
                    <span className="text-xs font-semibold text-[#F59E0B]">
                      {formatBytes(data.trashBytes)}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)] mt-1">
                    {data.trashBytes > 0
                      ? "Permanently delete trashed items to reclaim this space."
                      : "Trash is empty — no wasted space."}
                  </p>
                  <div className="mt-3 flex items-center gap-2">
                    <Link
                      href="/dashboard/trash"
                      className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] text-xs"
                    >
                      Manage Trash
                    </Link>
                    {data.trashBytes > 0 && (
                      <button
                        type="button"
                        onClick={() => setEmptyTrashOpen(true)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EF4444]/15 text-[#EF4444] text-xs font-medium"
                      >
                        <Trash2 className="w-3 h-3" />
                        Empty Now
                      </button>
                    )}
                  </div>
                </div>

                <div className="rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium">
                      Duplicate Content
                    </span>
                    <span className="text-xs font-semibold text-[#A78BFA]">
                      {formatBytes(data.duplicateReclaimableBytes)}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)] mt-1">
                    {data.duplicateGroups.length > 0
                      ? `${data.duplicateGroups.length} duplicate checksum group(s) detected.`
                      : "No identical duplicate files detected."}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Large Files Section */}
          <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-5 space-y-3">
            <h2 className="text-sm font-semibold inline-flex items-center gap-2">
              <FileWarning className="w-4 h-4 text-[#F59E0B]" />
              Large Files
            </h2>

            {data.largeFiles.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)] py-6 text-center">
                No uploaded files yet.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {data.largeFiles.map((file) => (
                  <Link
                    key={file.id}
                    href={`/dashboard/files/${file.id}`}
                    className="flex items-center justify-between gap-3 py-2.5 hover:bg-white/[0.025] px-2 rounded-lg transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FileIcon extension={file.extension} size="sm" />
                      <div className="min-w-0">
                        <p className="text-xs font-medium truncate">
                          {file.name}
                        </p>
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          {file.subject || "Academic"} ·{" "}
                          {formatDate(file.createdAt)}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-mono font-medium shrink-0">
                      {formatBytes(file.sizeBytes)}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      <ConfirmDialog
        open={emptyTrashOpen}
        destructive
        title="Empty Trash permanently?"
        description="All trashed files and folders will be permanently deleted."
        confirmLabel="Empty Trash"
        onConfirm={handleEmptyTrash}
        onCancel={() => setEmptyTrashOpen(false)}
      />
    </div>
  );
}
