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
      <div className="min-h-screen bg-[#0B0F17] text-[#F8FAFC] flex flex-col items-center justify-center p-6">
        <div className="max-w-lg w-full rounded-2xl bg-[#111622] border border-[#263042] p-7 shadow-2xl space-y-4">
          <BrandLogo size="lg" />
          <h1 className="text-xl font-semibold text-[#F8FAFC]">
            Database Setup Required on Vercel
          </h1>
          <div className="rounded-xl bg-[#0D1117] border border-[#263042] p-3.5 text-xs font-mono text-[#93C5FD] break-words">
            {error}
          </div>
          <p className="text-xs text-[#94A3B8]">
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
