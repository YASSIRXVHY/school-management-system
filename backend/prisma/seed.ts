import "dotenv/config";
import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const existing = await prisma.user.count();
  if (existing > 0) {
    console.log("Database already seeded, skipping.");
    return;
  }

  const passwordHash = await bcrypt.hash("Admin123!", 12);

  const admin = await prisma.user.create({
    data: {
      email: "admin@school.edu",
      passwordHash,
      role: Role.ADMIN,
      firstName: "System",
      lastName: "Administrator",
    },
  });

  const teacherUser = await prisma.user.create({
    data: {
      email: "teacher@school.edu",
      passwordHash: await bcrypt.hash("Teacher123!", 12),
      role: Role.TEACHER,
      firstName: "Jane",
      lastName: "Educator",
    },
  });

  const teacher = await prisma.teacher.create({
    data: {
      userId: teacherUser.id,
      employeeId: "T-1001",
      department: "Sciences",
    },
  });

  const math = await prisma.subject.create({ data: { name: "Mathematics", code: "MATH" } });
  const english = await prisma.subject.create({ data: { name: "English", code: "ENG" } });

  const class10a = await prisma.class.create({
    data: {
      name: "Grade 10 - Section A",
      gradeLevel: "10",
      academicYear: "2025-2026",
      room: "A-12",
    },
  });

  await prisma.classSubjectTeacher.createMany({
    data: [
      { classId: class10a.id, subjectId: math.id, teacherId: teacher.id },
      { classId: class10a.id, subjectId: english.id, teacherId: teacher.id },
    ],
  });

  const studentUser = await prisma.user.create({
    data: {
      email: "student@school.edu",
      passwordHash: await bcrypt.hash("Student123!", 12),
      role: Role.STUDENT,
      firstName: "Alex",
      lastName: "Learner",
    },
  });

  const student = await prisma.student.create({
    data: {
      userId: studentUser.id,
      studentNumber: "STU-10001",
      classId: class10a.id,
      dateOfBirth: new Date("2010-05-15"),
    },
  });

  await prisma.enrollment.create({
    data: { studentId: student.id, classId: class10a.id },
  });

  const exam = await prisma.exam.create({
    data: {
      name: "Quiz 1",
      classId: class10a.id,
      subjectId: math.id,
      examDate: new Date(),
    },
  });

  await prisma.grade.create({
    data: {
      studentId: student.id,
      subjectId: math.id,
      examId: exam.id,
      title: "Quiz 1",
      score: 88,
      maxScore: 100,
      letter: "B+",
    },
  });

  const fee = await prisma.fee.create({
    data: {
      studentId: student.id,
      title: "Tuition — Spring Term",
      amount: 1200,
      dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    },
  });

  await prisma.notification.create({
    data: {
      userId: studentUser.id,
      title: "Welcome",
      body: "Welcome to the School Management System demo.",
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: admin.id,
      action: "SEED",
      entity: "Database",
      metadata: { message: "Initial demo data" },
    },
  });

  console.log("Seed complete.");
  console.log("Admin:    admin@school.edu    / Admin123!");
  console.log("Teacher:  teacher@school.edu  / Teacher123!");
  console.log("Student:  student@school.edu  / Student123!");
  console.log(`Pending fee for demo: ${fee.title} (${fee.id})`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
