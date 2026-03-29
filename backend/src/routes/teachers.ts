import { Router } from "express";
import { Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireRoles, getUser } from "../middleware/auth.js";
import { teacherIdForUser } from "../utils/access.js";
import { writeAuditLog } from "../utils/audit.js";

export const teachersRouter = Router();
teachersRouter.use(requireAuth);

teachersRouter.get("/", async (req, res, next) => {
  try {
    const auth = getUser(req);
    const query = z
      .object({
        search: z.string().optional(),
        page: z.coerce.number().min(1).default(1),
        pageSize: z.coerce.number().min(1).max(100).default(20),
      })
      .parse(req.query);

    if (auth.role === Role.STUDENT) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }

    let where: object = query.search
      ? {
          OR: [
            { employeeId: { contains: query.search, mode: "insensitive" as const } },
            { user: { firstName: { contains: query.search, mode: "insensitive" as const } } },
            { user: { lastName: { contains: query.search, mode: "insensitive" as const } } },
            { department: { contains: query.search, mode: "insensitive" as const } },
          ],
        }
      : {};

    if (auth.role === Role.TEACHER) {
      const tid = await teacherIdForUser(auth.sub);
      if (!tid) {
        res.json({ items: [], total: 0, page: query.page, pageSize: query.pageSize });
        return;
      }
      where = { id: tid };
    }

    const [items, total] = await Promise.all([
      prisma.teacher.findMany({
        where,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        orderBy: { employeeId: "asc" },
        include: {
          user: { select: { id: true, email: true, firstName: true, lastName: true, phone: true } },
          assignments: {
            include: { class: true, subject: true },
          },
        },
      }),
      prisma.teacher.count({ where }),
    ]);

    res.json({ items, total, page: query.page, pageSize: query.pageSize });
  } catch (e) {
    next(e);
  }
});

teachersRouter.get("/:id", async (req, res, next) => {
  try {
    const auth = getUser(req);
    const id = z.string().uuid().parse(req.params.id);
    if (auth.role === Role.TEACHER) {
      const tid = await teacherIdForUser(auth.sub);
      if (tid !== id) {
        res.status(403).json({ error: "Forbidden" });
        return;
      }
    }
    const teacher = await prisma.teacher.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, email: true, firstName: true, lastName: true, phone: true } },
        assignments: { include: { class: true, subject: true } },
      },
    });
    if (!teacher) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json(teacher);
  } catch (e) {
    next(e);
  }
});

const updateSchema = z.object({
  firstName: z.string().min(1).max(100).optional(),
  lastName: z.string().min(1).max(100).optional(),
  phone: z.string().max(50).optional().nullable(),
  department: z.string().max(100).optional().nullable(),
});

teachersRouter.patch("/:id", requireRoles(Role.ADMIN), async (req, res, next) => {
  try {
    const id = z.string().uuid().parse(req.params.id);
    const body = updateSchema.parse(req.body);
    const auth = getUser(req);

    const teacher = await prisma.teacher.findUnique({ where: { id } });
    if (!teacher) {
      res.status(404).json({ error: "Not found" });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: teacher.userId },
        data: {
          firstName: body.firstName,
          lastName: body.lastName,
          phone: body.phone === null ? null : body.phone,
        },
      });
      await tx.teacher.update({
        where: { id },
        data: {
          department: body.department === undefined ? undefined : body.department,
        },
      });
    });

    await writeAuditLog({
      userId: auth.sub,
      action: "UPDATE",
      entity: "Teacher",
      entityId: id,
      metadata: body,
      req,
    });

    const updated = await prisma.teacher.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, email: true, firstName: true, lastName: true, phone: true } },
        assignments: { include: { class: true, subject: true } },
      },
    });
    res.json(updated);
  } catch (e) {
    next(e);
  }
});
