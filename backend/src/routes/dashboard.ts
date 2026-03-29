import { Router } from "express";
import { Role } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { requireAuth, getUser } from "../middleware/auth.js";
import { classIdsForTeacher, studentIdForUser, teacherIdForUser } from "../utils/access.js";

export const dashboardRouter = Router();
dashboardRouter.use(requireAuth);

dashboardRouter.get("/stats", async (req, res, next) => {
  try {
    const auth = getUser(req);

    if (auth.role === Role.STUDENT) {
      const sid = await studentIdForUser(auth.sub);
      if (!sid) {
        res.json({
          role: auth.role,
          pendingFees: 0,
          recentGrades: 0,
        });
        return;
      }
      const [pendingFees, recentGrades] = await Promise.all([
        prisma.fee.count({
          where: { studentId: sid, status: { in: ["PENDING", "PARTIAL"] } },
        }),
        prisma.grade.count({
          where: {
            studentId: sid,
            gradedAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
          },
        }),
      ]);
      res.json({ role: auth.role, pendingFees, recentGrades });
      return;
    }

    if (auth.role === Role.TEACHER) {
      const tid = await teacherIdForUser(auth.sub);
      const classes = tid ? await classIdsForTeacher(tid) : [];
      if (classes.length === 0) {
        res.json({
          role: auth.role,
          studentCount: 0,
          classCount: 0,
          attendanceToday: 0,
        });
        return;
      }

      const classFilter = {
        OR: [
          { classId: { in: classes } },
          { enrollments: { some: { classId: { in: classes } } } },
        ],
      };

      const studentCount = await prisma.student.count({ where: classFilter });
      const classCount = classes.length;
      const today = new Date();
      today.setUTCHours(0, 0, 0, 0);
      const attendanceToday =
        classes.length > 0
          ? await prisma.attendance.count({
              where: { classId: { in: classes }, date: today },
            })
          : 0;

      res.json({
        role: auth.role,
        studentCount,
        classCount,
        attendanceToday,
      });
      return;
    }

    if (auth.role !== Role.ADMIN) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    const [
      students,
      teachers,
      classes,
      users,
      attendanceToday,
      pendingFees,
      overdueFees,
    ] = await Promise.all([
      prisma.student.count(),
      prisma.teacher.count(),
      prisma.class.count(),
      prisma.user.count({ where: { isActive: true } }),
      prisma.attendance.count({ where: { date: today } }),
      prisma.fee.count({ where: { status: { in: ["PENDING", "PARTIAL"] } } }),
      prisma.fee.count({
        where: {
          status: { in: ["PENDING", "PARTIAL"] },
          dueDate: { lt: new Date() },
        },
      }),
    ]);

    res.json({
      role: auth.role,
      students,
      teachers,
      classes,
      users,
      attendanceToday,
      pendingFees,
      overdueFees,
    });
  } catch (e) {
    next(e);
  }
});
