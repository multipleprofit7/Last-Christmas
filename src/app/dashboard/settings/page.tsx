"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  User,
  Lock,
  Palette,
  HardDrive,
  Camera,
  Save,
  LogOut,
  Trash2,
} from "lucide-react";
import { useWorkspace } from "@/components/providers/workspace-context";
import { useToast } from "@/components/providers/toast-provider";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ACADEMIC_YEARS, SEMESTERS } from "@/lib/constants";
import { formatBytes } from "@/lib/format";

export default function ProfileSettingsPage() {
  const router = useRouter();
  const { user, storageUsedBytes, refreshUser } = useWorkspace();
  const { toast } = useToast();

  const [form, setForm] = useState({
    fullName: user.fullName || "",
    username: user.username,
    email: user.email,
    college: user.college || "",
    department: user.department || "",
    academicYear: user.academicYear || "",
    semester: user.semester || "",
    theme: user.theme === "light" ? "light" : "dark",
    defaultView: user.defaultView === "list" ? "list" : "grid",
  });

  const [passwords, setPasswords] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [avatarVersion, setAvatarVersion] = useState(0);
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: form.fullName,
          username: form.username,
          email: form.email,
          college: form.college || null,
          department: form.department || null,
          academicYear: form.academicYear || null,
          semester: form.semester || null,
          theme: form.theme,
          defaultView: form.defaultView,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Update failed", description: data.error, type: "error" });
      } else {
        toast({ title: "Profile & preferences saved", type: "success" });
        await refreshUser();
      }
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (passwords.newPassword !== passwords.confirmPassword) {
      toast({ title: "New passwords do not match", type: "error" });
      return;
    }
    setSavingPassword(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: passwords.currentPassword,
          newPassword: passwords.newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: "Password change failed",
          description: data.error,
          type: "error",
        });
      } else {
        toast({ title: "Password updated successfully", type: "success" });
        setPasswords({
          currentPassword: "",
          newPassword: "",
          confirmPassword: "",
        });
      }
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("avatar", file);
    const res = await fetch("/api/profile/avatar", { method: "POST", body: fd });
    const data = await res.json();
    if (res.ok) {
      toast({ title: "Profile picture updated", type: "success" });
      setAvatarVersion((v) => v + 1);
      await refreshUser();
    } else {
      toast({ title: "Upload failed", description: data.error, type: "error" });
    }
    e.target.value = "";
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  async function handleDeleteAccount() {
    const res = await fetch("/api/profile", { method: "DELETE" });
    if (res.ok) {
      toast({ title: "Account deleted", type: "info" });
      router.push("/");
      router.refresh();
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">
            Settings
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            Manage your profile, appearance, security, and academic defaults.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-1 text-xs">
          <Link
            href="/dashboard/settings"
            className="px-3.5 py-1.5 rounded-lg bg-[#A78BFA]/20 text-[var(--text-main)] font-medium"
          >
            Profile &amp; Preferences
          </Link>
          <Link
            href="/dashboard/settings/storage"
            className="px-3.5 py-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-main)]"
          >
            Storage Management
          </Link>
        </div>
      </div>

      {/* Profile & Preferences Form */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-6 space-y-6"
      >
        <div className="flex items-center gap-4">
          <div className="relative w-16 h-16 rounded-2xl bg-[#A78BFA]/20 border border-[#A78BFA]/35 flex items-center justify-center text-lg font-semibold text-[#A78BFA] overflow-hidden shrink-0">
            {user.avatarStorageKey ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={`/api/profile/avatar?v=${avatarVersion}`}
                alt={user.username}
                className="w-full h-full object-cover"
              />
            ) : (
              (user.fullName || user.username).slice(0, 2).toUpperCase()
            )}
          </div>
          <div>
            <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] hover:border-[#A78BFA]/40 text-xs font-medium cursor-pointer">
              <Camera className="w-3.5 h-3.5 text-[#A78BFA]" />
              Change Profile Picture
              <input
                type="file"
                accept="image/png,image/jpeg"
                className="hidden"
                onChange={handleAvatarUpload}
              />
            </label>
            <p className="text-[11px] text-[var(--text-secondary)] mt-1">
              PNG or JPEG up to 5 MB. Stored privately.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1.5">
              Full Name
            </label>
            <input
              type="text"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="w-full rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1.5">
              Username
            </label>
            <input
              type="text"
              required
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              className="w-full rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1.5">
              College
            </label>
            <input
              type="text"
              value={form.college}
              onChange={(e) => setForm({ ...form, college: e.target.value })}
              className="w-full rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1.5">
              Department
            </label>
            <input
              type="text"
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
              className="w-full rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-3.5 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1.5">
                Academic Year
              </label>
              <select
                value={form.academicYear}
                onChange={(e) =>
                  setForm({ ...form, academicYear: e.target.value })
                }
                className="w-full rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] px-2.5 py-2 text-xs"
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
              <label className="block text-xs text-[var(--text-secondary)] mb-1.5">
                Semester
              </label>
              <select
                value={form.semester}
                onChange={(e) => setForm({ ...form, semester: e.target.value })}
                className="w-full rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] px-2.5 py-2 text-xs"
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
        </div>

        {/* Appearance & Explorer Defaults */}
        <div className="pt-4 border-t border-[var(--border-subtle)] grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1.5 inline-flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-[#A78BFA]" />
              Theme Selection
            </label>
            <select
              value={form.theme}
              onChange={(e) => setForm({ ...form, theme: e.target.value })}
              className="w-full rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] px-3 py-2 text-sm"
            >
              <option value="dark">Dark Mode (Default)</option>
              <option value="light">Light Mode</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-[var(--text-secondary)] mb-1.5 inline-flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-[#A78BFA]" />
              Default File View
            </label>
            <select
              value={form.defaultView}
              onChange={(e) =>
                setForm({ ...form, defaultView: e.target.value })
              }
              className="w-full rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] px-3 py-2 text-sm"
            >
              <option value="grid">Grid View</option>
              <option value="list">List View</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-medium disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {savingProfile ? "Saving..." : "Save Profile & Preferences"}
          </button>
        </div>
      </form>

      {/* Change Password */}
      <form
        onSubmit={handleChangePassword}
        className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-6 space-y-4"
      >
        <h2 className="text-sm font-semibold inline-flex items-center gap-2">
          <Lock className="w-4 h-4 text-[#A78BFA]" />
          Change Password
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <input
            type="password"
            required
            placeholder="Current password"
            value={passwords.currentPassword}
            onChange={(e) =>
              setPasswords({ ...passwords, currentPassword: e.target.value })
            }
            className="rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-3.5 py-2 text-xs"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="New password (min 8 chars)"
            value={passwords.newPassword}
            onChange={(e) =>
              setPasswords({ ...passwords, newPassword: e.target.value })
            }
            className="rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-3.5 py-2 text-xs"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="Confirm new password"
            value={passwords.confirmPassword}
            onChange={(e) =>
              setPasswords({ ...passwords, confirmPassword: e.target.value })
            }
            className="rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus:border-[#A78BFA] focus:outline-none px-3.5 py-2 text-xs"
          />
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingPassword}
            className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] hover:border-[#A78BFA]/45 text-xs font-medium"
          >
            {savingPassword ? "Updating..." : "Update Password"}
          </button>
        </div>
      </form>

      {/* Storage Overview & Account Management */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-semibold inline-flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-[#A78BFA]" />
              Storage Usage
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              {formatBytes(storageUsedBytes)} used of{" "}
              {formatBytes(user.storageQuotaBytes)} quota.
            </p>
          </div>
          <Link
            href="/dashboard/settings/storage"
            className="mt-4 inline-flex items-center justify-center px-4 py-2 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] hover:border-[#A78BFA]/40 text-xs font-medium"
          >
            Open Storage Manager
          </Link>
        </div>

        <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-semibold">Account Management</h3>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Sign out of this browser session or permanently delete your vault.
            </p>
          </div>
          <div className="mt-4 flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleLogout}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-medium hover:bg-white/5"
            >
              <LogOut className="w-3.5 h-3.5" />
              Logout
            </button>
            <button
              type="button"
              onClick={() => setDeleteConfirm(true)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 text-xs font-medium text-[#EF4444] hover:bg-[#EF4444]/20"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete Account
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={deleteConfirm}
        destructive
        title="Permanently delete your account?"
        description="This will erase your profile, folder structure, and all private files stored in LAST CHRISTMAS. This cannot be undone."
        confirmLabel="Delete Account"
        onConfirm={handleDeleteAccount}
        onCancel={() => setDeleteConfirm(false)}
      />
    </div>
  );
}
