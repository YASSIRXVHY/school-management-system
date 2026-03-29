import { Router } from "express";
import { Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireRoles, getUser } from "../middleware/auth.js";
import {
  classIdsForTeacher,
  studentIdForUser,
  teacherIdForUser,
} from "../utils/access.js";
import { writeAuditLog } from "../utils/audit.js";

export const studentsRouter = Router();
studentsRouter.use(requireAuth);

studentsRouter.get("/", async (req, res, next) => {
  try {
    const auth = getUser(req);
    const query = z
      .object({
        search: z.string().optional(),
        classId: z.string().uuid().optional(),
        page: z.coerce.number().min(1).default(1),
        pageSize: z.coerce.number().min(1).max(100).default(20),
      })
      .parse(req.query);

    let classFilter: string[] | undefined;
    if (auth.role === Role.TEACHER) {
      const tid = await teacherIdForUser(auth.sub);
      if (!tid) {
        res.json({ items: [], total: 0, page: query.page, pageSize: query.pageSize });
        return;
      }
      classFilter = await classIdsForTeacher(tid);
      if (classFilter.length === 0) {
        res.json({ items: [], total: 0, page: query.page, pageSize: query.pageSize });
        return;
      }
    }

    const where = {
      AND: [
        query.classId
          ? { OR: [{ classId: query.classId }, { enrollments: { some: { classId: query.classId } } }] }
          : {},
        classFilter
          ? {
              OR: [
                { classId: { in: classFilter } },
                { enrollments: { some: { classId: { in: classFilter } } } },
              ],
            }
          : {},
        query.search
          ? {
              OR: [
                { studentNumber: { contains: query.search, mode: "insensitive" as const } },
                { user: { firstName: { contains: query.search, mode: "insensitive" as const } } },
                { user: { lastName: { contains: query.search, mode: "insensitive" as const } } },
                { user: { email: { contains: query.search, mode: "insensitive" as const } } },
              ],
            }
          : {},
      ],
    };

    if (auth.role === Role.STUDENT) {
      const sid = await studentIdForUser(auth.sub);
      if (!sid) {
        res.status(403).json({ error: "No student profile" });
        return;
      }
      const row = await prisma.student.findUnique({
        where: { id: sid },
        include: {
          user: { select: { id: true, email: true, firstName: true, lastName: true, phone: true } },
          class: true,
          enrollments: { include: { class: true } },
        },
      });
      res.json({ items: row ? [row] : [], total: row ? 1 : 0, page: 1, pageSize: 1 });
      return;
    }

    const [items, total] = await Promise.all([
      prisma.student.findMany({
        where,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        orderBy: { studentNumber: "asc" },
        include: {
          user: { select: { id: true, email: true, firstName: true, lastName: true, phone: true } },
          class: true,
          enrollments: { include: { class: true } },
          _count: { select: { grades: true } },
        },
      }),
      prisma.student.count({ where }),
    ]);

    res.json({ items, total, page: query.page, pageSize: query.pageSize });
  } catch (e) {
    next(e);
  }
});

studentsRouter.get("/:id", async (req, res, next) => {
  try {
    const auth = getUser(req);
    const id = z.string().uuid().parse(req.params.id);

    if (auth.role === Role.STUDENT) {
      const sid = await studentIdForUser(auth.sub);
      if (id !== sid) {
        res.status(403).json({ error: "Forbidden" });
        return;
      }
    } else if (auth.role === Role.TEACHER) {
      const tid = await teacherIdForUser(auth.sub);
      const allowed = tid
        ? await classIdsForTeacher(tid)
        : [];
      const st = await prisma.student.findFirst({
        where: {
          id,
          OR: [
            { classId: { in: allowed } },
            { enrollments: { some: { classId: { in: allowed } } } },
          ],
        },
      });
      if (!st) {
        res.status(403).json({ error: "Forbidden" });
        return;
      }
    }

    const student = await prisma.student.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            phone: true,
            isActive: true,
          },
        },
        class: true,
        enrollments: { include: { class: true } },
        grades: {
          take: 50,
          orderBy: { gradedAt: "desc" },
          include: { subject: true, exam: true },
        },
        fees: { orderBy: { dueDate: "desc" }, take: 20 },
      },
    });
    if (!student) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json(student);
  } catch (e) {
    next(e);
  }
});

const updateSchema = z.object({
  firstName: z.string().min(1).max(100).optional(),
  lastName: z.string().min(1).max(100).optional(),
  phone: z.string().max(50).optional().nullable(),
  dateOfBirth: z.string().datetime().optional().nullable(),
  classId: z.string().uuid().optional().nullable(),
});

studentsRouter.patch("/:id", requireRoles(Role.ADMIN), async (req, res, next) => {
  try {
    const id = z.string().uuid().parse(req.params.id);
    const body = updateSchema.parse(req.body);
    const auth = getUser(req);

    const student = await prisma.student.findUnique({
      where: { id },
      include: { user: true },
    });
    if (!student) {
      res.status(404).json({ error: "Not found" });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: student.userId },
        data: {
          firstName: body.firstName,
          lastName: body.lastName,
          phone: body.phone === null ? null : body.phone,
        },
      });
      await tx.student.update({
        where: { id },
        data: {
          dateOfBirth: body.dateOfBirth === undefined ? undefined : body.dateOfBirth ? new Date(body.dateOfBirth) : null,
          classId: body.classId === undefined ? undefined : body.classId,
        },
      });
    });

    await writeAuditLog({
      userId: auth.sub,
      action: "UPDATE",
      entity: "Student",
      entityId: id,
      metadata: body,
      req,
    });

    const updated = await prisma.student.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, email: true, firstName: true, lastName: true, phone: true } },
        class: true,
      },
    });
    res.json(updated);
  } catch (e) {
    next(e);
  }
});

studentsRouter.delete("/:id", requireRoles(Role.ADMIN), async (req, res, next) => {
  try {
    const id = z.string().uuid().parse(req.params.id);
    const auth = getUser(req);

    const student = await prisma.student.findUnique({ where: { id } });
    if (!student) {
      res.status(404).json({ error: "Not found" });
      return;
    }

    await prisma.$transaction([
      prisma.user.update({
        where: { id: student.userId },
        data: { isActive: false },
      }),
    ]);

    await writeAuditLog({
      userId: auth.sub,
      action: "SOFT_DELETE",
      entity: "Student",
      entityId: id,
      req,
    });
    res.status(204).send();
  } catch (e) {
    next(e);
  }
});
