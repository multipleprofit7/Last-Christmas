import { FileExplorer } from "@/components/explorer/file-explorer";

export default function FavoritesPage() {
  return (
    <FileExplorer
      title="Favorites"
      subtitle="Starred files and folders pinned for instant access before exams and labs."
      favoritesOnly
      showFolders={false}
    />
  );
}
