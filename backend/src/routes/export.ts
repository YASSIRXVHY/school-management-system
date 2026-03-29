import { Router } from "express";
import { Role } from "@prisma/client";
import { z } from "zod";
import ExcelJS from "exceljs";
import { prisma } from "../lib/prisma.js";
import { requireAuth, requireRoles, getUser } from "../middleware/auth.js";
import { classIdsForTeacher, teacherIdForUser } from "../utils/access.js";
import {
  addReportTitleRow,
  applyWorkbookMeta,
  attendanceStatusStyle,
  feeStatusStyle,
  styleDataRow,
  styleTableHeaderRow,
} from "../utils/excelReport.js";

export const exportRouter = Router();
exportRouter.use(requireAuth);

const CURRENCY_FMT = '"$"#,##0.00';

exportRouter.get("/attendance.xlsx", requireRoles(Role.ADMIN, Role.TEACHER), async (req, res, next) => {
  try {
    const auth = getUser(req);
    const q = z
      .object({
        classId: z.string().uuid(),
        from: z.string(),
        to: z.string(),
      })
      .parse(req.query);

    if (auth.role === Role.TEACHER) {
      const tid = await teacherIdForUser(auth.sub);
      const allowed = tid ? await classIdsForTeacher(tid) : [];
      if (!allowed.includes(q.classId)) {
        res.status(403).json({ error: "Forbidden" });
        return;
      }
    }

    const from = new Date(q.from);
    const to = new Date(q.to);

    const records = await prisma.attendance.findMany({
      where: {
        classId: q.classId,
        date: { gte: from, lte: to },
      },
      include: {
        student: {
          include: { user: { select: { firstName: true, lastName: true } } },
        },
        class: true,
      },
      orderBy: [{ date: "asc" }, { studentId: "asc" }],
    });

    const className = records[0]?.class.name ?? "Class";
    const wb = new ExcelJS.Workbook();
    applyWorkbookMeta(wb);
    const ws = wb.addWorksheet("Attendance", {
      views: [{ state: "frozen", ySplit: 4, activeCell: "A5", showGridLines: true }],
    });

    ws.columns = [
      { width: 12 },
      { width: 26 },
      { width: 14 },
      { width: 12 },
      { width: 28 },
      { width: 32 },
    ];

    addReportTitleRow(
      ws,
      "Attendance register",
      "F",
      `Class: ${className}  ·  Period: ${from.toISOString().slice(0, 10)} → ${to.toISOString().slice(0, 10)}  ·  Exported: ${new Date().toLocaleString()}  ·  Records: ${records.length}`
    );

    const headerRow = ws.getRow(4);
    headerRow.values = ["Date", "Student", "Student ID", "Status", "Class section", "Note"];
    styleTableHeaderRow(headerRow, 6);

    let rowIdx = 5;
    for (let i = 0; i < records.length; i++) {
      const r = records[i];
      const row = ws.getRow(rowIdx);
      row.values = [
        r.date.toISOString().slice(0, 10),
        `${r.student.user.lastName}, ${r.student.user.firstName}`,
        r.student.studentNumber,
        r.status,
        r.class.name,
        r.note ?? "",
      ];
      styleDataRow(row, 6, i % 2 === 1);
      const statusCell = row.getCell(4);
      const st = attendanceStatusStyle(r.status);
      statusCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: st.fill } };
      statusCell.font = {
        name: "Calibri",
        size: 10,
        bold: true,
        color: { argb: st.font },
      };
      statusCell.alignment = { vertical: "middle", horizontal: "center" };
      statusCell.border = {
        top: { style: "thin", color: { argb: "FFe2e8f0" } },
        left: { style: "thin", color: { argb: "FFe2e8f0" } },
        bottom: { style: "thin", color: { argb: "FFe2e8f0" } },
        right: { style: "thin", color: { argb: "FFe2e8f0" } },
      };
      rowIdx++;
    }

    ws.autoFilter = { from: "A4", to: `F${Math.max(4, rowIdx - 1)}` };

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="attendance-${className.replace(/[^\w\-]+/g, "_").slice(0, 40)}.xlsx"`
    );
    await wb.xlsx.write(res);
    res.end();
  } catch (e) {
    next(e);
  }
});

exportRouter.get("/fees.xlsx", requireRoles(Role.ADMIN), async (_req, res, next) => {
  try {
    const fees = await prisma.fee.findMany({
      include: {
        student: { include: { user: { select: { firstName: true, lastName: true } } } },
        payments: true,
      },
      orderBy: { dueDate: "desc" },
      take: 10_000,
    });

    const wb = new ExcelJS.Workbook();
    applyWorkbookMeta(wb);
    const ws = wb.addWorksheet("Fees", {
      views: [{ state: "frozen", ySplit: 4, activeCell: "A5", showGridLines: true }],
    });

    ws.columns = [
      { width: 28 },
      { width: 14 },
      { width: 30 },
      { width: 14 },
      { width: 14 },
      { width: 14 },
      { width: 12 },
      { width: 12 },
    ];

    addReportTitleRow(
      ws,
      "Fees & billing summary",
      "H",
      `All fee records  ·  Generated: ${new Date().toLocaleString()}  ·  Rows: ${fees.length}`
    );

    const headerRow = ws.getRow(4);
    headerRow.values = [
      "Student",
      "Student ID",
      "Fee title",
      "Amount",
      "Paid to date",
      "Balance",
      "Status",
      "Due date",
    ];
    styleTableHeaderRow(headerRow, 8);

    let totalAmount = 0;
    let totalPaid = 0;
    let rowIdx = 5;

    for (let i = 0; i < fees.length; i++) {
      const f = fees[i];
      const amt = Number(f.amount);
      const paid = Number(f.paidAmount);
      const balance = amt - paid;
      totalAmount += amt;
      totalPaid += paid;

      const row = ws.getRow(rowIdx);
      row.values = [
        `${f.student.user.lastName}, ${f.student.user.firstName}`,
        f.student.studentNumber,
        f.title,
        amt,
        paid,
        balance,
        f.status,
        new Date(f.dueDate),
      ];
      styleDataRow(row, 8, i % 2 === 1);

      [4, 5, 6].forEach((col) => {
        const cell = row.getCell(col);
        cell.numFmt = CURRENCY_FMT;
        cell.alignment = { vertical: "middle", horizontal: "right" };
      });

      const dueCell = row.getCell(8);
      dueCell.numFmt = "yyyy-mm-dd";
      dueCell.alignment = { vertical: "middle", horizontal: "center" };

      const statusCell = row.getCell(7);
      const st = feeStatusStyle(f.status);
      statusCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: st.fill } };
      statusCell.font = {
        name: "Calibri",
        size: 10,
        bold: true,
        color: { argb: st.font },
      };
      statusCell.alignment = { vertical: "middle", horizontal: "center" };
      statusCell.border = {
        top: { style: "thin", color: { argb: "FFe2e8f0" } },
        left: { style: "thin", color: { argb: "FFe2e8f0" } },
        bottom: { style: "thin", color: { argb: "FFe2e8f0" } },
        right: { style: "thin", color: { argb: "FFe2e8f0" } },
      };

      rowIdx++;
    }

    const sumRow = ws.getRow(rowIdx);
    sumRow.values = ["TOTALS", "", "", totalAmount, totalPaid, totalAmount - totalPaid, "", ""];
    for (let c = 1; c <= 8; c++) {
      const cell = sumRow.getCell(c);
      cell.border = {
        top: { style: "double", color: { argb: "FF1e293b" } },
        left: { style: "thin", color: { argb: "FFe2e8f0" } },
        bottom: { style: "thin", color: { argb: "FFe2e8f0" } },
        right: { style: "thin", color: { argb: "FFe2e8f0" } },
      };
      if (c <= 3) {
        cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FF0f172a" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFe0e7ff" } };
      } else if (c >= 4 && c <= 6) {
        cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FF0f172a" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFe0e7ff" } };
        cell.numFmt = CURRENCY_FMT;
        cell.alignment = { vertical: "middle", horizontal: "right" };
      } else {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFe0e7ff" } };
      }
    }
    sumRow.height = 22;

    ws.autoFilter = { from: "A4", to: `H${rowIdx - 1}` };

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader("Content-Disposition", 'attachment; filename="fees-summary.xlsx"');
    await wb.xlsx.write(res);
    res.end();
  } catch (e) {
    next(e);
  }
});
