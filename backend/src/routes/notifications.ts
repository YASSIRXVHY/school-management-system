import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireRoles, getUser } from "../middleware/auth.js";
import { Role } from "@prisma/client";

export const notificationsRouter = Router();
notificationsRouter.use(requireAuth);

notificationsRouter.get("/", async (req, res, next) => {
  try {
    const auth = getUser(req);
    const q = z
      .object({
        unreadOnly: z.coerce.boolean().optional(),
        page: z.coerce.number().min(1).default(1),
        pageSize: z.coerce.number().min(1).max(100).default(30),
      })
      .parse(req.query);

    const where = {
      userId: auth.sub,
      ...(q.unreadOnly ? { read: false } : {}),
    };

    const [items, total, unread] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      prisma.notification.count({ where }),
      prisma.notification.count({ where: { userId: auth.sub, read: false } }),
    ]);

    res.json({ items, total, unread, page: q.page, pageSize: q.pageSize });
  } catch (e) {
    next(e);
  }
});

notificationsRouter.patch("/:id/read", async (req, res, next) => {
  try {
    const auth = getUser(req);
    const id = z.string().uuid().parse(req.params.id);
    const n = await prisma.notification.updateMany({
      where: { id, userId: auth.sub },
      data: { read: true },
    });
    if (n.count === 0) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

notificationsRouter.post("/mark-all-read", async (req, res, next) => {
  try {
    const auth = getUser(req);
    await prisma.notification.updateMany({
      where: { userId: auth.sub, read: false },
      data: { read: true },
    });
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

const broadcastSchema = z.object({
  userIds: z.array(z.string().uuid()).min(1),
  title: z.string().min(1).max(200),
  body: z.string().min(1).max(5000),
});

notificationsRouter.post(
  "/broadcast",
  requireRoles(Role.ADMIN),
  async (req, res, next) => {
    try {
      const body = broadcastSchema.parse(req.body);
      await prisma.notification.createMany({
        data: body.userIds.map((userId) => ({
          userId,
          title: body.title,
          body: body.body,
        })),
      });
      res.status(201).json({ count: body.userIds.length });
    } catch (e) {
      next(e);
    }
  }
);
