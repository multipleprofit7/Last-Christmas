"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Files,
  FlaskConical,
  ClipboardList,
  Code2,
  BookOpen,
  FolderGit2,
  Star,
  Clock,
  Trash2,
  Settings,
  Search,
  Upload,
  FolderPlus,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  LogOut,
  HardDrive,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";
import { useWorkspace } from "@/components/providers/workspace-context";
import { CommandSearch } from "@/components/search/command-search";
import { UploadModal } from "@/components/upload/upload-modal";
import { CreateFolderModal } from "@/components/folders/create-folder-modal";
import { formatBytes } from "@/lib/format";

const NAV_ITEMS = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "All Files", href: "/dashboard/files", icon: Files },
  { label: "Practical Labs", href: "/dashboard/practical-labs", icon: FlaskConical },
  { label: "Assignments", href: "/dashboard/assignments", icon: ClipboardList },
  { label: "Programming Codes", href: "/dashboard/programming-codes", icon: Code2 },
  { label: "Notes & Documents", href: "/dashboard/notes", icon: BookOpen },
  { label: "Projects", href: "/dashboard/projects", icon: FolderGit2 },
  { label: "Favorites", href: "/dashboard/favorites", icon: Star },
  { label: "Recently Opened", href: "/dashboard/recent", icon: Clock },
  { label: "Trash", href: "/dashboard/trash", icon: Trash2 },
  { label: "Settings", href: "/dashboard/settings", icon: Settings },
] as const;

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, storageUsedBytes, openUpload, openCreateFolder, openSearch } =
    useWorkspace();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const pct =
    user.storageQuotaBytes > 0
      ? Math.min(100, Math.round((storageUsedBytes / user.storageQuotaBytes) * 100))
      : 0;

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  function isActive(href: string) {
    if (href === "/dashboard") return pathname === "/dashboard";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const sidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full">
      <div className="h-16 px-4 flex items-center justify-between border-b border-[var(--border-subtle)] shrink-0">
        <Link
          href="/dashboard"
          onClick={() => setMobileOpen(false)}
          className="overflow-hidden"
        >
          <BrandLogo size="sm" showWordmark={isMobile || !collapsed} />
        </Link>
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-main)]"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/5"
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              title={!isMobile && collapsed ? item.label : undefined}
              className={`flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] font-medium transition-colors ${
                active
                  ? "bg-[#A78BFA]/15 text-[var(--text-main)] border border-[#A78BFA]/25"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-white/[0.04] border border-transparent"
              }`}
            >
              <item.icon
                className={`w-4 h-4 shrink-0 ${
                  active ? "text-[#A78BFA]" : ""
                }`}
              />
              {(isMobile || !collapsed) && (
                <span className="truncate">{item.label}</span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Storage & Account Footer */}
      <div className="p-3 border-t border-[var(--border-subtle)] space-y-3 shrink-0">
        {(isMobile || !collapsed) && (
          <Link
            href="/dashboard/settings/storage"
            onClick={() => setMobileOpen(false)}
            className="block rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] hover:border-[#A78BFA]/35 p-3 transition-colors"
          >
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-main)]">
                <HardDrive className="w-3.5 h-3.5 text-[#A78BFA]" />
                Storage
              </span>
              <span className="text-[11px] text-[var(--text-secondary)]">
                {pct}%
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#16A34A] to-[#E5C158] transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-[var(--text-secondary)]">
              {formatBytes(storageUsedBytes)} of{" "}
              {formatBytes(user.storageQuotaBytes)}
            </p>
          </Link>
        )}

        <div className="flex items-center justify-between gap-2 px-1">
          <Link
            href="/dashboard/settings"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5 min-w-0"
          >
            <div className="w-8 h-8 rounded-full bg-[#A78BFA]/20 border border-[#A78BFA]/30 flex items-center justify-center text-xs font-semibold text-[#A78BFA] shrink-0 overflow-hidden">
              {user.avatarStorageKey ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src="/api/profile/avatar"
                  alt={user.username}
                  className="w-full h-full object-cover"
                />
              ) : (
                (user.fullName || user.username).slice(0, 2).toUpperCase()
              )}
            </div>
            {(isMobile || !collapsed) && (
              <div className="min-w-0">
                <p className="text-xs font-medium text-[var(--text-main)] truncate">
                  {user.fullName || user.username}
                </p>
                <p className="text-[11px] text-[var(--text-secondary)] truncate">
                  @{user.username}
                </p>
              </div>
            )}
          </Link>

          {(isMobile || !collapsed) && (
            <button
              type="button"
              onClick={handleLogout}
              title="Log out"
              className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[#EF4444] hover:bg-white/5"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--bg-main)] text-[var(--text-main)] flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:flex flex-col bg-[var(--bg-secondary)] border-r border-[var(--border-subtle)] sticky top-0 h-screen transition-all duration-200 shrink-0 ${
          collapsed ? "w-[72px]" : "w-64"
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden bg-black/70 backdrop-blur-sm"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="w-72 max-w-[85vw] h-full bg-[var(--bg-secondary)] border-r border-[var(--border-subtle)]"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 border-b border-[var(--border-subtle)] bg-[var(--bg-main)]/85 backdrop-blur-xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="md:hidden p-2 rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-main)]"
              aria-label="Open navigation menu"
            >
              <Menu className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={openSearch}
              className="w-full max-w-md flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] hover:border-[#A78BFA]/40 text-xs text-[var(--text-secondary)] transition-colors"
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Search className="w-3.5 h-3.5 text-[#A78BFA] shrink-0" />
                <span className="truncate">
                  Search files, subjects, practicals, tags...
                </span>
              </span>
              <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono rounded bg-white/[0.06] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                Ctrl K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openCreateFolder()}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--bg-card)] hover:bg-[var(--bg-card-hover)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-main)] transition-colors"
            >
              <FolderPlus className="w-3.5 h-3.5 text-[#A78BFA]" />
              New Folder
            </button>
            <button
              type="button"
              onClick={() => openUpload()}
              title="Upload files (Ctrl+U)"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#E5C158] to-[#d4af37] hover:opacity-95 text-[#060A09] text-xs font-semibold transition-all shadow-sm"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Global Modals */}
      <CommandSearch />
      <UploadModal />
      <CreateFolderModal />
    </div>
  );
}
