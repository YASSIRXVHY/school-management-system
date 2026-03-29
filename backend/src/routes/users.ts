import { Router } from "express";
import { Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireRoles, getUser } from "../middleware/auth.js";
import { hashPassword } from "../utils/password.js";
import { writeAuditLog } from "../utils/audit.js";

export const usersRouter = Router();

usersRouter.use(requireAuth);
usersRouter.use(requireRoles(Role.ADMIN));

const createUserSchema = z.discriminatedUnion("role", [
  z.object({
    role: z.literal("ADMIN"),
    email: z.string().email(),
    password: z.string().min(8).max(200),
    firstName: z.string().min(1).max(100),
    lastName: z.string().min(1).max(100),
    phone: z.string().max(50).optional(),
  }),
  z.object({
    role: z.literal("TEACHER"),
    email: z.string().email(),
    password: z.string().min(8).max(200),
    firstName: z.string().min(1).max(100),
    lastName: z.string().min(1).max(100),
    phone: z.string().max(50).optional(),
    employeeId: z.string().min(1).max(50),
    department: z.string().max(100).optional(),
  }),
  z.object({
    role: z.literal("STUDENT"),
    email: z.string().email(),
    password: z.string().min(8).max(200),
    firstName: z.string().min(1).max(100),
    lastName: z.string().min(1).max(100),
    phone: z.string().max(50).optional(),
    studentNumber: z.string().min(1).max(50),
    dateOfBirth: z
      .union([z.string().datetime(), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)])
      .optional(),
    classId: z.string().uuid().optional(),
  }),
]);

usersRouter.get("/", async (req, res, next) => {
  try {
    const q = z
      .object({
        search: z.string().optional(),
        role: z.nativeEnum(Role).optional(),
        page: z.coerce.number().min(1).default(1),
        pageSize: z.coerce.number().min(1).max(100).default(20),
      })
      .parse(req.query);

    const where = {
      ...(q.role ? { role: q.role } : {}),
      ...(q.search
        ? {
            OR: [
              { email: { contains: q.search, mode: "insensitive" as const } },
              { firstName: { contains: q.search, mode: "insensitive" as const } },
              { lastName: { contains: q.search, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
        select: {
          id: true,
          email: true,
          role: true,
          firstName: true,
          lastName: true,
          phone: true,
          isActive: true,
          createdAt: true,
        },
      }),
      prisma.user.count({ where }),
    ]);

    res.json({ items, total, page: q.page, pageSize: q.pageSize });
  } catch (e) {
    next(e);
  }
});

usersRouter.post("/", async (req, res, next) => {
  try {
    const body = createUserSchema.parse(req.body);
    const auth = getUser(req);
    const email = body.email.toLowerCase().trim();
    const passwordHash = await hashPassword(body.password);

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email,
          passwordHash,
          role: body.role,
          firstName: body.firstName,
          lastName: body.lastName,
          phone: body.phone,
        },
      });
      if (body.role === "TEACHER") {
        await tx.teacher.create({
          data: {
            userId: user.id,
            employeeId: body.employeeId,
            department: body.department,
          },
        });
      }
      if (body.role === "STUDENT") {
        let dob: Date | undefined;
        if (body.dateOfBirth) {
          dob =
            body.dateOfBirth.length === 10
              ? new Date(`${body.dateOfBirth}T12:00:00.000Z`)
              : new Date(body.dateOfBirth);
        }
        await tx.student.create({
          data: {
            userId: user.id,
            studentNumber: body.studentNumber,
            dateOfBirth: dob,
            classId: body.classId,
          },
        });
      }
      return user;
    });

    await writeAuditLog({
      userId: auth.sub,
      action: "CREATE",
      entity: "User",
      entityId: result.id,
      metadata: { role: result.role },
      req,
    });

    res.status(201).json({
      id: result.id,
      email: result.email,
      role: result.role,
      firstName: result.firstName,
      lastName: result.lastName,
    });
  } catch (e) {
    next(e);
  }
});

usersRouter.patch("/:id/active", async (req, res, next) => {
  try {
    const id = z.string().uuid().parse(req.params.id);
    const body = z.object({ isActive: z.boolean() }).parse(req.body);
    const auth = getUser(req);
    const updated = await prisma.user.update({
      where: { id },
      data: { isActive: body.isActive },
    });
    await writeAuditLog({
      userId: auth.sub,
      action: "UPDATE",
      entity: "User",
      entityId: id,
      metadata: { isActive: body.isActive },
      req,
    });
    res.json(updated);
  } catch (e) {
    next(e);
  }
});
