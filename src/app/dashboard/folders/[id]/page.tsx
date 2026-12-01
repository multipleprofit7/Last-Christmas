"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { FileExplorer } from "@/components/explorer/file-explorer";
import { ExplorerSkeleton } from "@/components/ui/skeleton";
import type { FolderItem } from "@/types/academic";

export default function FolderDetailsPage() {
  const params = useParams<{ id: string }>();
  const folderId = params.id;
  const [folder, setFolder] = useState<FolderItem | null>(null);
  const [breadcrumbs, setBreadcrumbs] = useState<
    Array<{ id: string; name: string }>
  >([]);
  const [notFoundError, setNotFoundError] = useState(false);

  useEffect(() => {
    if (!folderId) return;
    fetch(`/api/folders/${folderId}`)
      .then((r) => {
        if (!r.ok) {
          setNotFoundError(true);
          return null;
        }
        return r.json();
      })
      .then((d) => {
        if (d) {
          setFolder(d.folder);
          setBreadcrumbs(d.breadcrumbs || []);
        }
      })
      .catch(() => setNotFoundError(true));
  }, [folderId]);

  if (notFoundError) {
    return (
      <div className="py-16 text-center">
        <p className="text-base font-medium text-[var(--text-main)]">
          Folder not found
        </p>
        <p className="text-xs text-[var(--text-secondary)] mt-1">
          It may have been moved to Trash or deleted.
        </p>
        <Link
          href="/dashboard/files"
          className="mt-4 inline-flex items-center gap-1.5 text-xs text-[#A78BFA] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to All Files
        </Link>
      </div>
    );
  }

  if (!folder) {
    return <ExplorerSkeleton />;
  }

  const subtitleParts = [
    folder.college,
    folder.academicYear,
    folder.semester,
    folder.subject,
    folder.practicalNumber ? `Practical ${folder.practicalNumber}` : null,
    folder.assignmentNumber ? `Assignment ${folder.assignmentNumber}` : null,
  ].filter(Boolean);

  return (
    <FileExplorer
      title={folder.name}
      subtitle={
        subtitleParts.length > 0
          ? subtitleParts.join(" · ")
          : "Nested academic folder"
      }
      folderId={folderId}
      breadcrumbs={breadcrumbs}
    />
  );
}
