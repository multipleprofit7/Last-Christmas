import { FileExplorer } from "@/components/explorer/file-explorer";

export default function RecentlyOpenedPage() {
  return (
    <FileExplorer
      title="Recently Opened"
      subtitle="Files you recently previewed or inspected."
      recentOnly
      showFolders={false}
    />
  );
}
