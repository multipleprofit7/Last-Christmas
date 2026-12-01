import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { WorkspaceProvider } from "@/components/providers/workspace-context";
import { DashboardShell } from "@/components/layout/dashboard-shell";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }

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
      <DashboardShell>{children}</DashboardShell>
    </WorkspaceProvider>
  );
}
