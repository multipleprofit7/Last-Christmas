import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { WorkspaceProvider } from "@/components/providers/workspace-context";
import { FrontVault } from "@/components/front-vault/front-vault";
import { CommandSearch } from "@/components/search/command-search";
import { UploadModal } from "@/components/upload/upload-modal";
import { CreateFolderModal } from "@/components/folders/create-folder-modal";
import { BrandLogo } from "@/components/ui/brand-logo";

export const dynamic = "force-dynamic";

async function loadHomeVaultData() {
  try {
    const user = await getSessionUser();
    const agg = await prisma.fileRecord.aggregate({
      where: { userId: user.id },
      _sum: { sizeBytes: true },
    });
    return {
      user,
      storageUsedBytes: Number(agg._sum.sizeBytes ?? 0),
      error: null as string | null,
    };
  } catch (err) {
    return {
      user: null,
      storageUsedBytes: 0,
      error: err instanceof Error ? err.message : "Database connection failed",
    };
  }
}

export default async function HomePage() {
  const { user, storageUsedBytes, error } = await loadHomeVaultData();

  if (error || !user) {
    return (
      <div className="min-h-screen bg-[#080D0A] text-[#F5F5F0] winter-forest-bg flex flex-col items-center justify-center p-6">
        <div className="max-w-lg w-full rounded-3xl bg-[#111E16] border border-[#E8BD55]/35 p-7 shadow-2xl space-y-4">
          <BrandLogo size="lg" />
          <h1 className="text-xl font-semibold text-[#F5F5F0]">
            Database Setup Required on Vercel
          </h1>
          <p className="text-sm text-[#A4B0A6] leading-relaxed">
            The frontend deployed successfully, but the PostgreSQL database is
            not connected or initialized yet.
          </p>
          <div className="rounded-xl bg-[#080D0A] border border-[#E8BD55]/20 p-3.5 text-xs font-mono text-[#F5D98B] break-words">
            {error}
          </div>
          <ol className="list-decimal list-inside space-y-1.5 text-xs text-[#A4B0A6]">
            <li>
              Open your project in Vercel → <strong>Storage</strong> →
              Create/Connect a <strong>PostgreSQL</strong> database (Neon /
              Supabase / Prisma Postgres).
            </li>
            <li>
              Also create/connect a <strong>Blob</strong> store for uploaded
              files.
            </li>
            <li>
              Trigger a <strong>Redeploy</strong> in Vercel Deployments so
              Prisma pushes the tables automatically.
            </li>
          </ol>
        </div>
      </div>
    );
  }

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
