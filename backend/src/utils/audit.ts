import type { Request } from "express";
import { prisma } from "../lib/prisma.js";

export async function writeAuditLog(input: {
  userId: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
  req?: Request;
}): Promise<void> {
  try {
    const ip =
      input.req?.headers["x-forwarded-for"]?.toString().split(",")[0]?.trim() ??
      input.req?.socket.remoteAddress ??
      null;

    await prisma.auditLog.create({
      data: {
        userId: input.userId ?? undefined,
        action: input.action,
        entity: input.entity,
        entityId: input.entityId ?? null,
        metadata: input.metadata as object | undefined,
        ip: ip ?? undefined,
      },
    });
  } catch {
    // Never fail request on audit failure
  }
}
