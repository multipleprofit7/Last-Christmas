export interface TagItem {
  id: string;
  name: string;
  color: string;
}

export interface FileItem {
  id: string;
  userId: string;
  folderId: string | null;
  name: string;
  originalName: string;
  extension: string;
  mimeType: string;
  sizeBytes: number;
  checksumSha256: string;
  category: string;
  college: string | null;
  department: string | null;
  academicYear: string | null;
  semester: string | null;
  subject: string | null;
  labSubject: string | null;
  practicalNumber: string | null;
  assignmentNumber: string | null;
  experimentTitle: string | null;
  programmingLanguage: string | null;
  description: string | null;
  version: number;
  isDeleted: boolean;
  deletedAt: string | null;
  lastOpenedAt: string | null;
  createdAt: string;
  updatedAt: string;
  isFavorite?: boolean;
  tags?: TagItem[];
  codePreview?: string | null;
  folder?: { id: string; name: string } | null;
  versions?: Array<{
    id: string;
    version: number;
    sizeBytes: number;
    checksumSha256: string;
    note: string | null;
    createdAt: string;
  }>;
}

export interface FolderItem {
  id: string;
  userId: string;
  parentId: string | null;
  name: string;
  category: string;
  college: string | null;
  department: string | null;
  academicYear: string | null;
  semester: string | null;
  subject: string | null;
  practicalNumber: string | null;
  assignmentNumber: string | null;
  color: string;
  isDeleted: boolean;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
  isFavorite?: boolean;
  fileCount?: number;
  childCount?: number;
}

export interface UserProfile {
  id: string;
  email: string;
  username: string;
  fullName: string | null;
  avatarStorageKey: string | null;
  college: string | null;
  department: string | null;
  academicYear: string | null;
  semester: string | null;
  theme: "dark" | "light" | string;
  defaultView: "grid" | "list" | string;
  storageQuotaBytes: number;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityItem {
  id: string;
  action: string;
  entityType: "FILE" | "FOLDER" | string;
  entityId: string;
  entityName: string;
  details: string | null;
  createdAt: string;
}
