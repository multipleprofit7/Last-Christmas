"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { UserProfile } from "@/types/academic";

interface WorkspaceContextValue {
  user: UserProfile;
  storageUsedBytes: number;
  refreshUser: () => Promise<void>;
  refreshTick: number;
  triggerRefresh: () => void;
  openUpload: (defaultFolderId?: string | null, defaultCategory?: string) => void;
  openCreateFolder: (defaultParentId?: string | null, defaultCategory?: string) => void;
  openSearch: () => void;
  uploadModalState: {
    open: boolean;
    folderId: string | null;
    category?: string;
  };
  closeUpload: () => void;
  folderModalState: {
    open: boolean;
    parentId: string | null;
    category?: string;
  };
  closeCreateFolder: () => void;
  searchOpen: boolean;
  setSearchOpen: (v: boolean) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used within WorkspaceProvider");
  }
  return ctx;
}

export function WorkspaceProvider({
  initialUser,
  initialStorageUsedBytes,
  children,
}: {
  initialUser: UserProfile;
  initialStorageUsedBytes: number;
  children: React.ReactNode;
}) {
  const [user, setUser] = useState<UserProfile>(initialUser);
  const [storageUsedBytes, setStorageUsedBytes] = useState(
    initialStorageUsedBytes
  );
  const [refreshTick, setRefreshTick] = useState(0);

  const [uploadModalState, setUploadModalState] = useState<{
    open: boolean;
    folderId: string | null;
    category?: string;
  }>({ open: false, folderId: null });

  const [folderModalState, setFolderModalState] = useState<{
    open: boolean;
    parentId: string | null;
    category?: string;
  }>({ open: false, parentId: null });

  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute(
      "data-theme",
      user.theme === "light" ? "light" : "dark"
    );
  }, [user.theme]);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me");
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
        setStorageUsedBytes(data.storageUsedBytes);
      }
    } catch {
      // ignore
    }
  }, []);

  const triggerRefresh = useCallback(() => {
    setRefreshTick((t) => t + 1);
    refreshUser();
  }, [refreshUser]);

  const openUpload = useCallback(
    (defaultFolderId: string | null = null, defaultCategory?: string) => {
      setUploadModalState({
        open: true,
        folderId: defaultFolderId,
        category: defaultCategory,
      });
    },
    []
  );

  const closeUpload = useCallback(() => {
    setUploadModalState((s) => ({ ...s, open: false }));
  }, []);

  const openCreateFolder = useCallback(
    (defaultParentId: string | null = null, defaultCategory?: string) => {
      setFolderModalState({
        open: true,
        parentId: defaultParentId,
        category: defaultCategory,
      });
    },
    []
  );

  const closeCreateFolder = useCallback(() => {
    setFolderModalState((s) => ({ ...s, open: false }));
  }, []);

  const openSearch = useCallback(() => setSearchOpen(true), []);

  // Global keyboard shortcuts: Ctrl+K (Search), Ctrl+U (Upload)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (mod && e.key.toLowerCase() === "u") {
        e.preventDefault();
        setUploadModalState((s) => ({ ...s, open: true }));
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <WorkspaceContext.Provider
      value={{
        user,
        storageUsedBytes,
        refreshUser,
        refreshTick,
        triggerRefresh,
        openUpload,
        openCreateFolder,
        openSearch,
        uploadModalState,
        closeUpload,
        folderModalState,
        closeCreateFolder,
        searchOpen,
        setSearchOpen,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}
