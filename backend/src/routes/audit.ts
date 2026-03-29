import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireRoles } from "../middleware/auth.js";
import { Role } from "@prisma/client";

export const auditRouter = Router();
auditRouter.use(requireAuth);
auditRouter.use(requireRoles(Role.ADMIN));

auditRouter.get("/", async (req, res, next) => {
  try {
    const q = z
      .object({
        entity: z.string().optional(),
        action: z.string().optional(),
        userId: z.string().uuid().optional(),
        from: z.string().datetime().optional(),
        to: z.string().datetime().optional(),
        page: z.coerce.number().min(1).default(1),
        pageSize: z.coerce.number().min(1).max(200).default(50),
      })
      .parse(req.query);

    const where = {
      entity: q.entity,
      action: q.action,
      userId: q.userId,
      ...(q.from || q.to
        ? {
            createdAt: {
              ...(q.from ? { gte: new Date(q.from) } : {}),
              ...(q.to ? { lte: new Date(q.to) } : {}),
            },
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
        include: {
          user: { select: { email: true, firstName: true, lastName: true } },
        },
      }),
      prisma.auditLog.count({ where }),
    ]);

    res.json({ items, total, page: q.page, pageSize: q.pageSize });
  } catch (e) {
    next(e);
  }
});
