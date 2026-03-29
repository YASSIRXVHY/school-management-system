import { Router } from "express";
import { Role, type Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { Decimal } from "@prisma/client/runtime/library";
import { requireAuth, requireRoles, getUser } from "../middleware/auth.js";
import {
  classIdsForTeacher,
  studentIdForUser,
  teacherIdForUser,
} from "../utils/access.js";
import { writeAuditLog } from "../utils/audit.js";
import PDFDocument from "pdfkit";

export const gradesRouter = Router();
gradesRouter.use(requireAuth);

async function teacherTeachesSubjectInClass(
  teacherId: string,
  classId: string,
  subjectId: string
): Promise<boolean> {
  const row = await prisma.classSubjectTeacher.findFirst({
    where: { teacherId, classId, subjectId },
  });
  return !!row;
}

gradesRouter.get("/", async (req, res, next) => {
  try {
    const auth = getUser(req);
    const q = z
      .object({
        studentId: z.string().uuid().optional(),
        classId: z.string().uuid().optional(),
        subjectId: z.string().uuid().optional(),
        page: z.coerce.number().min(1).default(1),
        pageSize: z.coerce.number().min(1).max(100).default(30),
      })
      .parse(req.query);

    if (auth.role === Role.STUDENT) {
      const sid = await studentIdForUser(auth.sub);
      if (!sid) {
        res.json({ items: [], total: 0, page: 1, pageSize: q.pageSize });
        return;
      }
      const [items, total] = await Promise.all([
        prisma.grade.findMany({
          where: { studentId: sid },
          skip: (q.page - 1) * q.pageSize,
          take: q.pageSize,
          orderBy: { gradedAt: "desc" },
          include: { subject: true, exam: true },
        }),
        prisma.grade.count({ where: { studentId: sid } }),
      ]);
      res.json({ items, total, page: q.page, pageSize: q.pageSize });
      return;
    }

    const andParts: Prisma.GradeWhereInput[] = [];
    if (q.studentId) {
      andParts.push({ studentId: q.studentId });
    }
    if (q.subjectId) {
      andParts.push({ subjectId: q.subjectId });
    }
    if (q.classId) {
      andParts.push({
        OR: [
          { student: { classId: q.classId } },
          { student: { enrollments: { some: { classId: q.classId } } } },
        ],
      });
    }

    if (auth.role === Role.TEACHER) {
      const tid = await teacherIdForUser(auth.sub);
      if (!tid) {
        res.json({ items: [], total: 0, page: q.page, pageSize: q.pageSize });
        return;
      }
      const classes = await classIdsForTeacher(tid);
      if (classes.length === 0) {
        res.json({ items: [], total: 0, page: q.page, pageSize: q.pageSize });
        return;
      }
      if (q.classId && q.subjectId) {
        const ok = await teacherTeachesSubjectInClass(tid, q.classId, q.subjectId);
        if (!ok) {
          res.status(403).json({ error: "Forbidden" });
          return;
        }
      } else if (q.classId) {
        const ok = classes.includes(q.classId);
        if (!ok) {
          res.status(403).json({ error: "Forbidden" });
          return;
        }
      }
      andParts.push({
        OR: [
          { student: { classId: { in: classes } } },
          { student: { enrollments: { some: { classId: { in: classes } } } } },
        ],
      });
    }

    const where: Prisma.GradeWhereInput = andParts.length ? { AND: andParts } : {};

    const [items, total] = await Promise.all([
      prisma.grade.findMany({
        where,
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
        orderBy: { gradedAt: "desc" },
        include: {
          subject: true,
          exam: true,
          student: { include: { user: { select: { firstName: true, lastName: true } } } },
        },
      }),
      prisma.grade.count({ where }),
    ]);
    res.json({ items, total, page: q.page, pageSize: q.pageSize });
  } catch (e) {
    next(e);
  }
});

const gradeBody = z.object({
  studentId: z.string().uuid(),
  subjectId: z.string().uuid(),
  classId: z.string().uuid(),
  examId: z.string().uuid().optional(),
  title: z.string().min(1).max(200),
  score: z.number(),
  maxScore: z.number().positive().default(100),
  letter: z.string().max(5).optional(),
  comments: z.string().max(2000).optional(),
});

gradesRouter.post("/", requireRoles(Role.ADMIN, Role.TEACHER), async (req, res, next) => {
  try {
    const auth = getUser(req);
    const body = gradeBody.parse(req.body);

    if (auth.role === Role.TEACHER) {
      const tid = await teacherIdForUser(auth.sub);
      if (!tid) {
        res.status(403).json({ error: "Forbidden" });
        return;
      }
      const ok = await teacherTeachesSubjectInClass(tid, body.classId, body.subjectId);
      if (!ok) {
        res.status(403).json({ error: "Not assigned to this class/subject" });
        return;
      }
    }

    const g = await prisma.grade.create({
      data: {
        studentId: body.studentId,
        subjectId: body.subjectId,
        examId: body.examId,
        title: body.title,
        score: new Decimal(body.score),
        maxScore: new Decimal(body.maxScore),
        letter: body.letter,
        comments: body.comments,
      },
    });

    await writeAuditLog({
      userId: auth.sub,
      action: "CREATE",
      entity: "Grade",
      entityId: g.id,
      req,
    });

    res.status(201).json(g);
  } catch (e) {
    next(e);
  }
});

gradesRouter.get("/report-card/:studentId", async (req, res, next) => {
  try {
    const auth = getUser(req);
    const studentId = z.string().uuid().parse(req.params.studentId);

    if (auth.role === Role.STUDENT) {
      const sid = await studentIdForUser(auth.sub);
      if (sid !== studentId) {
        res.status(403).json({ error: "Forbidden" });
        return;
      }
    }

    const student = await prisma.student.findUnique({
      where: { id: studentId },
      include: {
        user: { select: { firstName: true, lastName: true } },
        class: true,
        grades: {
          orderBy: { gradedAt: "desc" },
          include: { subject: true, exam: true },
        },
      },
    });
    if (!student) {
      res.status(404).json({ error: "Not found" });
      return;
    }

    const bySubject = new Map<
      string,
      { subject: string; grades: { title: string; score: string; max: string; at: string }[] }
    >();
    for (const g of student.grades) {
      const key = g.subjectId;
      const bucket =
        bySubject.get(key) ?? { subject: g.subject.name, grades: [] };
      bucket.grades.push({
        title: g.title,
        score: g.score.toString(),
        max: g.maxScore.toString(),
        at: g.gradedAt.toISOString(),
      });
      bySubject.set(key, bucket);
    }

    res.json({
      student: {
        id: student.id,
        name: `${student.user.firstName} ${student.user.lastName}`,
        class: student.class,
        number: student.studentNumber,
      },
      subjects: [...bySubject.values()],
    });
  } catch (e) {
    next(e);
  }
});

gradesRouter.get("/report-card/:studentId/pdf", async (req, res, next) => {
  try {
    const auth = getUser(req);
    const studentId = z.string().uuid().parse(req.params.studentId);

    if (auth.role === Role.STUDENT) {
      const sid = await studentIdForUser(auth.sub);
      if (sid !== studentId) {
        res.status(403).json({ error: "Forbidden" });
        return;
      }
    }

    const student = await prisma.student.findUnique({
      where: { id: studentId },
      include: {
        user: { select: { firstName: true, lastName: true } },
        class: true,
        grades: { orderBy: { gradedAt: "desc" }, include: { subject: true } },
      },
    });
    if (!student) {
      res.status(404).json({ error: "Not found" });
      return;
    }

    const doc = new PDFDocument({ margin: 50 });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="report-${student.studentNumber}.pdf"`
    );
    doc.pipe(res);

    doc.fontSize(18).text("Report Card", { align: "center" });
    doc.moveDown();
    doc.fontSize(12);
    doc.text(`Student: ${student.user.firstName} ${student.user.lastName}`);
    doc.text(`ID: ${student.studentNumber}`);
    if (student.class) {
      doc.text(`Class: ${student.class.name} (${student.class.academicYear})`);
    }
    doc.moveDown();

    for (const g of student.grades) {
      doc.text(`${g.subject.name} — ${g.title}: ${g.score} / ${g.maxScore}`);
    }
    doc.end();
  } catch (e) {
    next(e);
  }
});

const examSchema = z.object({
  name: z.string().min(1).max(200),
  classId: z.string().uuid(),
  subjectId: z.string().uuid(),
  examDate: z.string().datetime().optional(),
});

gradesRouter.post("/exams", requireRoles(Role.ADMIN, Role.TEACHER), async (req, res, next) => {
  try {
    const auth = getUser(req);
    const body = examSchema.parse(req.body);

    if (auth.role === Role.TEACHER) {
      const tid = await teacherIdForUser(auth.sub);
      if (!tid) {
        res.status(403).json({ error: "Forbidden" });
        return;
      }
      const ok = await teacherTeachesSubjectInClass(tid, body.classId, body.subjectId);
      if (!ok) {
        res.status(403).json({ error: "Not assigned" });
        return;
      }
    }

    const exam = await prisma.exam.create({
      data: {
        name: body.name,
        classId: body.classId,
        subjectId: body.subjectId,
        examDate: body.examDate ? new Date(body.examDate) : null,
      },
    });
    await writeAuditLog({
      userId: auth.sub,
      action: "CREATE",
      entity: "Exam",
      entityId: exam.id,
      req,
    });
    res.status(201).json(exam);
  } catch (e) {
    next(e);
  }
});
