import { Router } from "express";
import { Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireRoles, getUser } from "../middleware/auth.js";
import { classIdsForTeacher, teacherIdForUser } from "../utils/access.js";
import { writeAuditLog } from "../utils/audit.js";

export const classesRouter = Router();
classesRouter.use(requireAuth);

const subjectSchema = z.object({
  name: z.string().min(1).max(120),
  code: z.string().max(20).optional(),
});

classesRouter.get("/subjects", async (_req, res, next) => {
  try {
    const items = await prisma.subject.findMany({ orderBy: { name: "asc" } });
    res.json({ items });
  } catch (e) {
    next(e);
  }
});

classesRouter.post("/subjects", requireRoles(Role.ADMIN), async (req, res, next) => {
  try {
    const body = subjectSchema.parse(req.body);
    const auth = getUser(req);
    const s = await prisma.subject.create({ data: body });
    await writeAuditLog({
      userId: auth.sub,
      action: "CREATE",
      entity: "Subject",
      entityId: s.id,
      req,
    });
    res.status(201).json(s);
  } catch (e) {
    next(e);
  }
});

classesRouter.get("/", async (req, res, next) => {
  try {
    const auth = getUser(req);
    const query = z
      .object({
        search: z.string().optional(),
        academicYear: z.string().optional(),
        page: z.coerce.number().min(1).default(1),
        pageSize: z.coerce.number().min(1).max(100).default(20),
      })
      .parse(req.query);

    let idFilter: string[] | undefined;
    if (auth.role === Role.TEACHER) {
      const tid = await teacherIdForUser(auth.sub);
      idFilter = tid ? await classIdsForTeacher(tid) : [];
      if (idFilter.length === 0) {
        res.json({ items: [], total: 0, page: query.page, pageSize: query.pageSize });
        return;
      }
    }

    const where = {
      AND: [
        idFilter ? { id: { in: idFilter } } : {},
        query.academicYear ? { academicYear: query.academicYear } : {},
        query.search
          ? {
              OR: [
                { name: { contains: query.search, mode: "insensitive" as const } },
                { gradeLevel: { contains: query.search, mode: "insensitive" as const } },
                { room: { contains: query.search, mode: "insensitive" as const } },
              ],
            }
          : {},
      ],
    };

    const [items, total] = await Promise.all([
      prisma.class.findMany({
        where,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        orderBy: [{ academicYear: "desc" }, { name: "asc" }],
        include: {
          _count: { select: { students: true, enrollments: true } },
          assignments: {
            include: { teacher: { include: { user: { select: { firstName: true, lastName: true } } } }, subject: true },
          },
        },
      }),
      prisma.class.count({ where }),
    ]);

    res.json({ items, total, page: query.page, pageSize: query.pageSize });
  } catch (e) {
    next(e);
  }
});

classesRouter.get("/:id", async (req, res, next) => {
  try {
    const auth = getUser(req);
    const id = z.string().uuid().parse(req.params.id);

    if (auth.role === Role.TEACHER) {
      const tid = await teacherIdForUser(auth.sub);
      const allowed = tid ? await classIdsForTeacher(tid) : [];
      if (!allowed.includes(id)) {
        res.status(403).json({ error: "Forbidden" });
        return;
      }
    }

    const cls = await prisma.class.findUnique({
      where: { id },
      include: {
        students: {
          include: { user: { select: { firstName: true, lastName: true, email: true } } },
        },
        enrollments: {
          include: { student: { include: { user: { select: { firstName: true, lastName: true } } } } },
        },
        assignments: {
          include: {
            subject: true,
            teacher: { include: { user: { select: { firstName: true, lastName: true } } } },
          },
        },
      },
    });
    if (!cls) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json(cls);
  } catch (e) {
    next(e);
  }
});

const createSchema = z.object({
  name: z.string().min(1).max(120),
  gradeLevel: z.string().min(1).max(50),
  academicYear: z.string().min(1).max(20),
  room: z.string().max(50).optional(),
});

classesRouter.post("/", requireRoles(Role.ADMIN), async (req, res, next) => {
  try {
    const body = createSchema.parse(req.body);
    const auth = getUser(req);
    const cls = await prisma.class.create({ data: body });
    await writeAuditLog({
      userId: auth.sub,
      action: "CREATE",
      entity: "Class",
      entityId: cls.id,
      req,
    });
    res.status(201).json(cls);
  } catch (e) {
    next(e);
  }
});

classesRouter.patch("/:id", requireRoles(Role.ADMIN), async (req, res, next) => {
  try {
    const id = z.string().uuid().parse(req.params.id);
    const body = createSchema.partial().parse(req.body);
    const auth = getUser(req);
    const cls = await prisma.class.update({ where: { id }, data: body });
    await writeAuditLog({
      userId: auth.sub,
      action: "UPDATE",
      entity: "Class",
      entityId: id,
      metadata: body,
      req,
    });
    res.json(cls);
  } catch (e) {
    next(e);
  }
});

classesRouter.delete("/:id", requireRoles(Role.ADMIN), async (req, res, next) => {
  try {
    const id = z.string().uuid().parse(req.params.id);
    const auth = getUser(req);
    await prisma.class.delete({ where: { id } });
    await writeAuditLog({
      userId: auth.sub,
      action: "DELETE",
      entity: "Class",
      entityId: id,
      req,
    });
    res.status(204).send();
  } catch (e) {
    next(e);
  }
});

const assignSchema = z.object({
  subjectId: z.string().uuid(),
  teacherId: z.string().uuid(),
});

classesRouter.post("/:id/assignments", requireRoles(Role.ADMIN), async (req, res, next) => {
  try {
    const classId = z.string().uuid().parse(req.params.id);
    const body = assignSchema.parse(req.body);
    const auth = getUser(req);
    const row = await prisma.classSubjectTeacher.upsert({
      where: {
        classId_subjectId: { classId, subjectId: body.subjectId },
      },
      create: { classId, subjectId: body.subjectId, teacherId: body.teacherId },
      update: { teacherId: body.teacherId },
    });
    await writeAuditLog({
      userId: auth.sub,
      action: "UPSERT",
      entity: "ClassSubjectTeacher",
      entityId: row.id,
      metadata: body,
      req,
    });
    res.status(201).json(row);
  } catch (e) {
    next(e);
  }
});

const enrollSchema = z.object({
  studentId: z.string().uuid(),
});

classesRouter.post("/:id/enrollments", requireRoles(Role.ADMIN), async (req, res, next) => {
  try {
    const classId = z.string().uuid().parse(req.params.id);
    const body = enrollSchema.parse(req.body);
    const auth = getUser(req);

    await prisma.$transaction([
      prisma.enrollment.upsert({
        where: {
          studentId_classId: { studentId: body.studentId, classId },
        },
        create: { studentId: body.studentId, classId },
        update: {},
      }),
      prisma.student.updateMany({
        where: { id: body.studentId, classId: null },
        data: { classId },
      }),
    ]);

    await writeAuditLog({
      userId: auth.sub,
      action: "ENROLL",
      entity: "Enrollment",
      entityId: `${body.studentId}:${classId}`,
      req,
    });
    res.status(201).json({ ok: true });
  } catch (e) {
    next(e);
  }
});

classesRouter.delete(
  "/:id/enrollments/:studentId",
  requireRoles(Role.ADMIN),
  async (req, res, next) => {
    try {
      const classId = z.string().uuid().parse(req.params.id);
      const studentId = z.string().uuid().parse(req.params.studentId);
      const auth = getUser(req);
      await prisma.enrollment.deleteMany({ where: { classId, studentId } });
      await writeAuditLog({
        userId: auth.sub,
        action: "UNENROLL",
        entity: "Enrollment",
        entityId: `${studentId}:${classId}`,
        req,
      });
      res.status(204).send();
    } catch (e) {
      next(e);
    }
  }
);
