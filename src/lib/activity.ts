import { prisma } from "@/lib/prisma";

export type ActivityAction =
  | "UPLOADED"
  | "DOWNLOADED"
  | "RENAMED"
  | "FOLDER_CREATED"
  | "MOVED"
  | "COPIED"
  | "DELETED"
  | "RESTORED"
  | "PERMANENTLY_DELETED"
  | "UPDATED_METADATA"
  | "OPENED"
  | "FAVORITED";

export async function logActivity(params: {
  userId: string;
  action: ActivityAction;
  entityType: "FILE" | "FOLDER";
  entityId: string;
  entityName: string;
  details?: string;
}) {
  try {
    await prisma.recentActivity.create({
      data: {
        userId: params.userId,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId,
        entityName: params.entityName,
        details: params.details ?? null,
      },
    });
  } catch {
    // Non-fatal: activity log failure shouldn't break primary operation
  }
}
