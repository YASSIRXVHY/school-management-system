import { prisma } from "../lib/prisma.js";
import type { Role } from "@prisma/client";

export async function teacherIdForUser(userId: string): Promise<string | null> {
  const row = await prisma.teacher.findUnique({
    where: { userId },
    select: { id: true },
  });
  return row?.id ?? null;
}

export async function studentIdForUser(userId: string): Promise<string | null> {
  const row = await prisma.student.findUnique({
    where: { userId },
    select: { id: true },
  });
  return row?.id ?? null;
}

export async function classIdsForTeacher(teacherId: string): Promise<string[]> {
  const rows = await prisma.classSubjectTeacher.findMany({
    where: { teacherId },
    select: { classId: true },
    distinct: ["classId"],
  });
  return rows.map((r) => r.classId);
}

export function assertAdmin(role: Role): void {
  if (role !== "ADMIN") {
    throw new Error("Forbidden");
  }
}
