import { Router } from "express";
import { FeeStatus, Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { Decimal } from "@prisma/client/runtime/library";
import { requireAuth, requireRoles, getUser } from "../middleware/auth.js";
import { studentIdForUser } from "../utils/access.js";
import { writeAuditLog } from "../utils/audit.js";

export const feesRouter = Router();
feesRouter.use(requireAuth);

async function notifyUser(userId: string, title: string, body: string): Promise<void> {
  await prisma.notification.create({
    data: { userId, title, body },
  });
}

feesRouter.get("/", async (req, res, next) => {
  try {
    const auth = getUser(req);
    const q = z
      .object({
        status: z.nativeEnum(FeeStatus).optional(),
        studentId: z.string().uuid().optional(),
        search: z.string().optional(),
        page: z.coerce.number().min(1).default(1),
        pageSize: z.coerce.number().min(1).max(100).default(20),
      })
      .parse(req.query);

    if (auth.role === Role.STUDENT) {
      const sid = await studentIdForUser(auth.sub);
      if (!sid) {
        res.json({ items: [], total: 0, page: 1, pageSize: q.pageSize });
        return;
      }
      const where = { studentId: sid, ...(q.status ? { status: q.status } : {}) };
      const [items, total] = await Promise.all([
        prisma.fee.findMany({
          where,
          include: { payments: true },
          orderBy: { dueDate: "asc" },
          skip: (q.page - 1) * q.pageSize,
          take: q.pageSize,
        }),
        prisma.fee.count({ where }),
      ]);
      res.json({ items, total, page: q.page, pageSize: q.pageSize });
      return;
    }

    const where = {
      status: q.status,
      studentId: q.studentId,
      ...(q.search
        ? {
            OR: [
              { title: { contains: q.search, mode: "insensitive" as const } },
              { student: { studentNumber: { contains: q.search, mode: "insensitive" as const } } },
              {
                student: {
                  user: { lastName: { contains: q.search, mode: "insensitive" as const } },
                },
              },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.fee.findMany({
        where,
        include: {
          student: { include: { user: { select: { firstName: true, lastName: true } } } },
          payments: true,
        },
        orderBy: { dueDate: "desc" },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      prisma.fee.count({ where }),
    ]);
    res.json({ items, total, page: q.page, pageSize: q.pageSize });
  } catch (e) {
    next(e);
  }
});

const createFeeSchema = z.object({
  studentId: z.string().uuid(),
  title: z.string().min(1).max(200),
  amount: z.number().positive(),
  dueDate: z.string().datetime(),
  description: z.string().max(2000).optional(),
});

feesRouter.post("/", requireRoles(Role.ADMIN), async (req, res, next) => {
  try {
    const body = createFeeSchema.parse(req.body);
    const auth = getUser(req);

    const student = await prisma.student.findUnique({
      where: { id: body.studentId },
      include: { user: true },
    });
    if (!student) {
      res.status(404).json({ error: "Student not found" });
      return;
    }

    const fee = await prisma.fee.create({
      data: {
        studentId: body.studentId,
        title: body.title,
        amount: new Decimal(body.amount),
        dueDate: new Date(body.dueDate),
        description: body.description,
        status: "PENDING",
      },
    });

    await notifyUser(
      student.userId,
      "New fee posted",
      `${body.title}: ${body.amount} due ${new Date(body.dueDate).toLocaleDateString()}`
    );

    await writeAuditLog({
      userId: auth.sub,
      action: "CREATE",
      entity: "Fee",
      entityId: fee.id,
      req,
    });
    res.status(201).json(fee);
  } catch (e) {
    next(e);
  }
});

const paySchema = z.object({
  amount: z.number().positive(),
  method: z.string().max(50).optional(),
});

feesRouter.post("/:id/pay", requireRoles(Role.ADMIN), async (req, res, next) => {
  try {
    const id = z.string().uuid().parse(req.params.id);
    const body = paySchema.parse(req.body);
    const auth = getUser(req);

    const fee = await prisma.fee.findUnique({
      where: { id },
      include: { student: { include: { user: true } } },
    });
    if (!fee) {
      res.status(404).json({ error: "Not found" });
      return;
    }

    const payAmt = new Decimal(body.amount);
    const newPaid = fee.paidAmount.add(payAmt);
    let status: FeeStatus = fee.status;
    if (newPaid.greaterThanOrEqualTo(fee.amount)) {
      status = "PAID";
    } else if (newPaid.greaterThan(0)) {
      status = "PARTIAL";
    }

    await prisma.$transaction([
      prisma.feePayment.create({
        data: { feeId: id, amount: payAmt, method: body.method },
      }),
      prisma.fee.update({
        where: { id },
        data: { paidAmount: newPaid, status },
      }),
    ]);

    if (status === "PAID") {
      await notifyUser(
        fee.student.userId,
        "Fee paid",
        `${fee.title} is fully paid. Thank you.`
      );
    }

    await writeAuditLog({
      userId: auth.sub,
      action: "PAYMENT",
      entity: "Fee",
      entityId: id,
      metadata: { amount: body.amount },
      req,
    });

    const updated = await prisma.fee.findUnique({
      where: { id },
      include: { payments: true },
    });
    res.json(updated);
  } catch (e) {
    next(e);
  }
});

feesRouter.get("/alerts/pending", requireRoles(Role.ADMIN), async (_req, res, next) => {
  try {
    const now = new Date();
    const items = await prisma.fee.findMany({
      where: {
        status: { in: ["PENDING", "PARTIAL"] },
        dueDate: { lt: now },
      },
      include: {
        student: { include: { user: { select: { firstName: true, lastName: true, email: true } } } },
      },
      orderBy: { dueDate: "asc" },
      take: 200,
    });
    res.json({ items, count: items.length });
  } catch (e) {
    next(e);
  }
});
