import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { WorkspaceProvider } from "@/components/providers/workspace-context";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { BrandLogo } from "@/components/ui/brand-logo";

export const dynamic = "force-dynamic";

async function loadDashboardLayoutData() {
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

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, storageUsedBytes, error } = await loadDashboardLayoutData();

  if (error) {
    return (
      <div className="min-h-screen bg-[#080D0A] text-[#F5F5F0] winter-forest-bg flex flex-col items-center justify-center p-6">
        <div className="max-w-lg w-full rounded-3xl bg-[#111E16] border border-[#E8BD55]/35 p-7 shadow-2xl space-y-4">
          <BrandLogo size="lg" />
          <h1 className="text-xl font-semibold text-[#F5F5F0]">
            Database Setup Required on Vercel
          </h1>
          <div className="rounded-xl bg-[#080D0A] border border-[#E8BD55]/20 p-3.5 text-xs font-mono text-[#F5D98B] break-words">
            {error}
          </div>
          <p className="text-xs text-[#A4B0A6]">
            Connect a PostgreSQL database and Blob store in Vercel →{" "}
            <strong>Storage</strong>, then click <strong>Redeploy</strong>.
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    redirect("/login");
  }

  return (
    <WorkspaceProvider
      initialUser={user}
      initialStorageUsedBytes={storageUsedBytes}
    >
      <DashboardShell>{children}</DashboardShell>
    </WorkspaceProvider>
  );
}
