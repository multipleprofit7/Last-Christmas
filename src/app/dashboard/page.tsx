"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Files,
  FlaskConical,
  ClipboardList,
  FolderGit2,
  HardDrive,
  Upload,
  FolderPlus,
  Clock,
  Star,
  Activity,
  ArrowRight,
  Folder,
} from "lucide-react";
import { useWorkspace } from "@/components/providers/workspace-context";
import { FileIcon } from "@/components/explorer/file-icon";
import { Skeleton } from "@/components/ui/skeleton";
import { formatBytes, formatRelativeTime } from "@/lib/format";
import type { ActivityItem, FileItem, FolderItem } from "@/types/academic";

interface DashboardResponse {
  stats: {
    totalFiles: number;
    totalPracticalLabs: number;
    totalAssignments: number;
    totalProjects: number;
    totalCodes: number;
    totalNotes: number;
    foldersCount: number;
    trashCount: number;
    storageUsedBytes: number;
    storageQuotaBytes: number;
  };
  recentlyUploaded: FileItem[];
  recentlyOpened: FileItem[];
  favorites: Array<{
    id: string;
    type: "FILE" | "FOLDER";
    file: FileItem | null;
    folder: FolderItem | null;
  }>;
  recentActivity: ActivityItem[];
}

export default function DashboardPage() {
  const { refreshTick, openUpload, openCreateFolder } = useWorkspace();
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/dashboard")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d) setData(d);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshTick]);

  const stats = data?.stats;

  const statCards = [
    {
      label: "Total Files",
      value: stats ? String(stats.totalFiles) : "—",
      icon: Files,
      href: "/dashboard/files",
      accent: "#A78BFA",
    },
    {
      label: "Total Practical Labs",
      value: stats ? String(stats.totalPracticalLabs) : "—",
      icon: FlaskConical,
      href: "/dashboard/practical-labs",
      accent: "#8B5CF6",
    },
    {
      label: "Total Assignments",
      value: stats ? String(stats.totalAssignments) : "—",
      icon: ClipboardList,
      href: "/dashboard/assignments",
      accent: "#38BDF8",
    },
    {
      label: "Total Projects",
      value: stats ? String(stats.totalProjects) : "—",
      icon: FolderGit2,
      href: "/dashboard/projects",
      accent: "#22C55E",
    },
    {
      label: "Storage Used",
      value: stats ? formatBytes(stats.storageUsedBytes) : "—",
      sub: stats ? `of ${formatBytes(stats.storageQuotaBytes)}` : undefined,
      icon: HardDrive,
      href: "/dashboard/settings/storage",
      accent: "#F59E0B",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-main)]">
            Welcome back.
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Everything you&apos;ve worked on, organized in one place.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => openCreateFolder()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] border border-[var(--border-subtle)] text-xs font-medium transition-colors"
          >
            <FolderPlus className="w-4 h-4 text-[#A78BFA]" />
            Quick Create Folder
          </button>
          <button
            type="button"
            onClick={() => openUpload()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-medium transition-colors shadow-sm"
          >
            <Upload className="w-4 h-4" />
            Quick Upload
          </button>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {statCards.map((card) => (
          <Link
            key={card.label}
            href={card.href}
            className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] hover:border-[#A78BFA]/40 p-4 transition-all group"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs text-[var(--text-secondary)]">
                {card.label}
              </span>
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center"
                style={{
                  backgroundColor: `${card.accent}18`,
                  color: card.accent,
                }}
              >
                <card.icon className="w-4 h-4" />
              </div>
            </div>
            {loading ? (
              <Skeleton className="h-7 w-16 mt-3" />
            ) : (
              <div className="mt-2.5">
                <p className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-main)]">
                  {card.value}
                </p>
                {card.sub && (
                  <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                    {card.sub}
                  </p>
                )}
              </div>
            )}
          </Link>
        ))}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 8 cols: Recently Uploaded, Recently Opened, Favorites */}
        <div className="lg:col-span-8 space-y-5">
          {/* Recently Uploaded */}
          <section className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-[var(--text-main)]">
                Recently Uploaded Files
              </h2>
              <Link
                href="/dashboard/files"
                className="inline-flex items-center gap-1 text-xs text-[#A78BFA] hover:underline"
              >
                View all <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            {loading ? (
              <div className="space-y-2.5">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : data && data.recentlyUploaded.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {data.recentlyUploaded.map((file) => (
                  <Link
                    key={file.id}
                    href={`/dashboard/files/${file.id}`}
                    className="flex items-center gap-3 rounded-xl bg-[var(--bg-secondary)]/70 border border-[var(--border-subtle)] hover:border-[#A78BFA]/40 p-3 transition-colors"
                  >
                    <FileIcon
                      fileId={file.id}
                      extension={file.extension}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-[var(--text-main)] truncate">
                        {file.name}
                      </p>
                      <p className="text-[11px] text-[var(--text-secondary)] truncate">
                        {file.subject || "Academic"} ·{" "}
                        {formatBytes(file.sizeBytes)} ·{" "}
                        {formatRelativeTime(file.createdAt)}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-[var(--text-secondary)]">
                No files uploaded yet. Click <strong>Quick Upload</strong> to add
                your first practical, assignment, or note.
              </div>
            )}
          </section>

          {/* Recently Opened + Favorites */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <section className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-5">
              <div className="flex items-center justify-between mb-3.5">
                <h2 className="text-sm font-semibold inline-flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#A78BFA]" />
                  Recently Opened
                </h2>
                <Link
                  href="/dashboard/recent"
                  className="text-xs text-[#A78BFA] hover:underline"
                >
                  See all
                </Link>
              </div>
              {data && data.recentlyOpened.length > 0 ? (
                <div className="space-y-2">
                  {data.recentlyOpened.map((file) => (
                    <Link
                      key={file.id}
                      href={`/dashboard/files/${file.id}`}
                      className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl hover:bg-white/[0.04] transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileIcon extension={file.extension} size="sm" />
                        <div className="min-w-0">
                          <p className="text-xs font-medium truncate">
                            {file.name}
                          </p>
                          <p className="text-[11px] text-[var(--text-secondary)] truncate">
                            {file.lastOpenedAt
                              ? formatRelativeTime(file.lastOpenedAt)
                              : ""}
                          </p>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[var(--text-secondary)] py-6 text-center">
                  Files you preview will appear here automatically.
                </p>
              )}
            </section>

            <section className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-5">
              <div className="flex items-center justify-between mb-3.5">
                <h2 className="text-sm font-semibold inline-flex items-center gap-2">
                  <Star className="w-4 h-4 text-[#F59E0B]" />
                  Favorite Resources
                </h2>
                <Link
                  href="/dashboard/favorites"
                  className="text-xs text-[#A78BFA] hover:underline"
                >
                  See all
                </Link>
              </div>
              {data && data.favorites.length > 0 ? (
                <div className="space-y-2">
                  {data.favorites.map((fav) =>
                    fav.file ? (
                      <Link
                        key={fav.id}
                        href={`/dashboard/files/${fav.file.id}`}
                        className="flex items-center gap-2.5 p-2.5 rounded-xl hover:bg-white/[0.04] transition-colors"
                      >
                        <FileIcon
                          extension={fav.file.extension}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-medium truncate">
                            {fav.file.name}
                          </p>
                          <p className="text-[11px] text-[var(--text-secondary)] truncate">
                            {fav.file.subject || formatBytes(fav.file.sizeBytes)}
                          </p>
                        </div>
                      </Link>
                    ) : fav.folder ? (
                      <Link
                        key={fav.id}
                        href={`/dashboard/folders/${fav.folder.id}`}
                        className="flex items-center gap-2.5 p-2.5 rounded-xl hover:bg-white/[0.04] transition-colors"
                      >
                        <div className="w-8 h-8 rounded-lg bg-[#A78BFA]/15 flex items-center justify-center text-[#A78BFA] shrink-0">
                          <Folder className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-medium truncate">
                            {fav.folder.name}
                          </p>
                          <p className="text-[11px] text-[var(--text-secondary)] truncate">
                            Folder
                          </p>
                        </div>
                      </Link>
                    ) : null
                  )}
                </div>
              ) : (
                <p className="text-xs text-[var(--text-secondary)] py-6 text-center">
                  Star important practicals, notes, or folders for quick access.
                </p>
              )}
            </section>
          </div>
        </div>

        {/* Right 4 cols: Recent Activity Timeline */}
        <section className="lg:col-span-4 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-5 h-fit">
          <div className="flex items-center gap-2 mb-4">
            <Activity className="w-4 h-4 text-[#A78BFA]" />
            <h2 className="text-sm font-semibold text-[var(--text-main)]">
              Recent Activity Timeline
            </h2>
          </div>

          {loading ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : data && data.recentActivity.length > 0 ? (
            <div className="relative pl-4 space-y-4 before:absolute before:left-1.5 before:top-1.5 before:bottom-1.5 before:w-px before:bg-[var(--border-subtle)]">
              {data.recentActivity.map((act) => (
                <div key={act.id} className="relative">
                  <span className="absolute -left-[13px] top-1.5 w-2 h-2 rounded-full bg-[#A78BFA]" />
                  <p className="text-xs text-[var(--text-main)] leading-snug">
                    <span className="font-medium capitalize">
                      {act.action.toLowerCase().replace(/_/g, " ")}
                    </span>{" "}
                    <span className="text-[var(--text-secondary)]">
                      {act.entityName}
                    </span>
                  </p>
                  {act.details && (
                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                      {act.details}
                    </p>
                  )}
                  <p className="text-[10px] text-[var(--text-secondary)]/75 mt-0.5">
                    {formatRelativeTime(act.createdAt)}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[var(--text-secondary)] py-8 text-center">
              Your uploads, folder changes, downloads, and restores will appear
              here.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
