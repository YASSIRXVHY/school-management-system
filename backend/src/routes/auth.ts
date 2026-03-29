import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { hashPassword, verifyPassword } from "../utils/password.js";
import { signToken } from "../utils/jwt.js";
import { writeAuditLog } from "../utils/audit.js";
import { requireAuth, getUser } from "../middleware/auth.js";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(200),
});

export const authRouter = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
});

authRouter.get("/me", requireAuth, async (req, res, next) => {
  try {
    const u = getUser(req);
    const user = await prisma.user.findUnique({
      where: { id: u.sub },
      select: {
        id: true,
        email: true,
        role: true,
        firstName: true,
        lastName: true,
        isActive: true,
      },
    });
    if (!user || !user.isActive) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    res.json({
      id: user.id,
      email: user.email,
      role: user.role,
      firstName: user.firstName,
      lastName: user.lastName,
    });
  } catch (e) {
    next(e);
  }
});

authRouter.post("/login", loginLimiter, async (req, res, next) => {
  try {
    const body = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({
      where: { email: body.email.toLowerCase().trim() },
    });
    if (!user || !user.isActive) {
      res.status(401).json({ error: "Invalid credentials" });
      return;
    }
    const ok = await verifyPassword(body.password, user.passwordHash);
    if (!ok) {
      res.status(401).json({ error: "Invalid credentials" });
      return;
    }
    const token = signToken({
      sub: user.id,
      role: user.role,
      email: user.email,
    });
    await writeAuditLog({
      userId: user.id,
      action: "LOGIN",
      entity: "User",
      entityId: user.id,
      req,
    });
    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        firstName: user.firstName,
        lastName: user.lastName,
      },
    });
  } catch (e) {
    next(e);
  }
});

authRouter.post("/bootstrap-admin", loginLimiter, async (req, res, next) => {
  try {
    const count = await prisma.user.count();
    if (count > 0) {
      res.status(403).json({ error: "Bootstrap disabled: users already exist" });
      return;
    }
    const body = z
      .object({
        email: z.string().email(),
        password: z.string().min(8).max(200),
        firstName: z.string().min(1).max(100),
        lastName: z.string().min(1).max(100),
      })
      .parse(req.body);

    const passwordHash = await hashPassword(body.password);
    const user = await prisma.user.create({
      data: {
        email: body.email.toLowerCase().trim(),
        passwordHash,
        role: "ADMIN",
        firstName: body.firstName,
        lastName: body.lastName,
      },
    });
    const token = signToken({
      sub: user.id,
      role: user.role,
      email: user.email,
    });
    res.status(201).json({
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        firstName: user.firstName,
        lastName: user.lastName,
      },
    });
  } catch (e) {
    next(e);
  }
});
