import { Router } from "express";
import { AttendanceStatus, Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireRoles, getUser } from "../middleware/auth.js";
import {
  classIdsForTeacher,
  studentIdForUser,
  teacherIdForUser,
} from "../utils/access.js";
import { writeAuditLog } from "../utils/audit.js";

export const attendanceRouter = Router();
attendanceRouter.use(requireAuth);

attendanceRouter.get("/report", async (req, res, next) => {
  try {
    const auth = getUser(req);
    const q = z
      .object({
        classId: z.string().uuid(),
        from: z.string(),
        to: z.string(),
      })
      .parse(req.query);

    const from = new Date(q.from);
    const to = new Date(q.to);

    if (auth.role === Role.TEACHER) {
      const tid = await teacherIdForUser(auth.sub);
      const allowed = tid ? await classIdsForTeacher(tid) : [];
      if (!allowed.includes(q.classId)) {
        res.status(403).json({ error: "Forbidden" });
        return;
      }
    }

    const records = await prisma.attendance.findMany({
      where: {
        classId: q.classId,
        date: { gte: from, lte: to },
      },
      include: {
        student: { include: { user: { select: { firstName: true, lastName: true } } } },
      },
      orderBy: [{ date: "asc" }, { studentId: "asc" }],
    });

    const byDate = new Map<string, typeof records>();
    for (const r of records) {
      const key = r.date.toISOString().slice(0, 10);
      const list = byDate.get(key) ?? [];
      list.push(r);
      byDate.set(key, list);
    }

    const summary = {
      total: records.length,
      present: records.filter((r) => r.status === "PRESENT").length,
      absent: records.filter((r) => r.status === "ABSENT").length,
      late: records.filter((r) => r.status === "LATE").length,
      excused: records.filter((r) => r.status === "EXCUSED").length,
    };

    res.json({ records, byDate: Object.fromEntries(byDate), summary });
  } catch (e) {
    next(e);
  }
});

const upsertSchema = z.object({
  classId: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  entries: z
    .array(
      z.object({
        studentId: z.string().uuid(),
        status: z.nativeEnum(AttendanceStatus),
        note: z.string().max(500).optional(),
      })
    )
    .min(1),
});

attendanceRouter.post("/bulk", requireRoles(Role.ADMIN, Role.TEACHER), async (req, res, next) => {
  try {
    const auth = getUser(req);
    const body = upsertSchema.parse(req.body);

    if (auth.role === Role.TEACHER) {
      const tid = await teacherIdForUser(auth.sub);
      const allowed = tid ? await classIdsForTeacher(tid) : [];
      if (!allowed.includes(body.classId)) {
        res.status(403).json({ error: "Forbidden" });
        return;
      }
    }

    const day = new Date(`${body.date}T12:00:00.000Z`);

    await prisma.$transaction(
      body.entries.map((e) =>
        prisma.attendance.upsert({
          where: {
            studentId_classId_date: {
              studentId: e.studentId,
              classId: body.classId,
              date: day,
            },
          },
          create: {
            studentId: e.studentId,
            classId: body.classId,
            date: day,
            status: e.status,
            note: e.note,
          },
          update: { status: e.status, note: e.note },
        })
      )
    );

    await writeAuditLog({
      userId: auth.sub,
      action: "UPSERT_BULK",
      entity: "Attendance",
      entityId: body.classId,
      metadata: { date: body.date, count: body.entries.length },
      req,
    });

    res.json({ ok: true, count: body.entries.length });
  } catch (e) {
    next(e);
  }
});

attendanceRouter.get("/me", async (req, res, next) => {
  try {
    const auth = getUser(req);
    if (auth.role !== Role.STUDENT) {
      res.status(403).json({ error: "Students only" });
      return;
    }
    const sid = await studentIdForUser(auth.sub);
    if (!sid) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    const q = z
      .object({
        from: z.string().optional(),
        to: z.string().optional(),
      })
      .parse(req.query);

    const from = q.from ? new Date(q.from) : undefined;
    const to = q.to ? new Date(q.to) : undefined;

    const records = await prisma.attendance.findMany({
      where: {
        studentId: sid,
        ...(from && to ? { date: { gte: from, lte: to } } : {}),
      },
      include: { class: true },
      orderBy: { date: "desc" },
      take: 200,
    });
    res.json({ records });
  } catch (e) {
    next(e);
  }
});
