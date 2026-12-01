import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { WorkspaceProvider } from "@/components/providers/workspace-context";
import { FrontVault } from "@/components/front-vault/front-vault";
import { CommandSearch } from "@/components/search/command-search";
import { UploadModal } from "@/components/upload/upload-modal";
import { CreateFolderModal } from "@/components/folders/create-folder-modal";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getSessionUser();

  const agg = await prisma.fileRecord.aggregate({
    where: { userId: user.id },
    _sum: { sizeBytes: true },
  });

  const storageUsedBytes = Number(agg._sum.sizeBytes ?? 0);

  return (
    <WorkspaceProvider
      initialUser={user}
      initialStorageUsedBytes={storageUsedBytes}
    >
      <FrontVault />
      <CommandSearch />
      <UploadModal />
      <CreateFolderModal />
    </WorkspaceProvider>
  );
}
