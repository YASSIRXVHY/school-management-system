import type ExcelJS from "exceljs";

const NAVY = "FF0f172a";
const NAVY_LIGHT = "FF1e293b";
const WHITE = "FFFFFFFF";
const SLATE_100 = "FFf1f5f9";
const SLATE_200 = "FFe2e8f0";
const SLATE_500 = "FF64748b";
const SLATE_700 = "FF334155";
const GREEN_BG = "FFecfdf5";
const GREEN_TEXT = "FF047857";
const AMBER_BG = "FFfffbeb";
const AMBER_TEXT = "FFb45309";
const RED_BG = "FFfef2f2";
const RED_TEXT = "FFb91c1c";

const thinBorder: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: SLATE_200 } },
  left: { style: "thin", color: { argb: SLATE_200 } },
  bottom: { style: "thin", color: { argb: SLATE_200 } },
  right: { style: "thin", color: { argb: SLATE_200 } },
};

function borderAll(cell: ExcelJS.Cell): void {
  cell.border = thinBorder as ExcelJS.Borders;
}

export function applyWorkbookMeta(wb: ExcelJS.Workbook): void {
  wb.creator = "School Management System";
  wb.created = new Date();
  wb.modified = new Date();
  wb.properties.date1904 = false;
}

export function addReportTitleRow(
  ws: ExcelJS.Worksheet,
  title: string,
  mergeToCol: string,
  subtitle?: string
): void {
  ws.mergeCells(`A1:${mergeToCol}1`);
  const titleCell = ws.getCell("A1");
  titleCell.value = title;
  titleCell.font = { name: "Calibri", size: 18, bold: true, color: { argb: NAVY } };
  titleCell.alignment = { vertical: "middle", horizontal: "left" };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: SLATE_100 } };
  borderAll(titleCell);
  ws.getRow(1).height = 36;

  if (subtitle) {
    ws.mergeCells(`A2:${mergeToCol}2`);
    const sub = ws.getCell("A2");
    sub.value = subtitle;
    sub.font = { name: "Calibri", size: 10, color: { argb: SLATE_500 } };
    sub.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    sub.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFfafafa" } };
    borderAll(sub);
    ws.getRow(2).height = subtitle.length > 80 ? 36 : 22;
  }
}

export function styleTableHeaderRow(row: ExcelJS.Row, colCount: number): void {
  for (let c = 1; c <= colCount; c++) {
    const cell = row.getCell(c);
    cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: WHITE } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY_LIGHT } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    borderAll(cell);
  }
  row.height = 24;
}

export function styleDataRow(row: ExcelJS.Row, colCount: number, zebra: boolean): void {
  const fill = zebra
    ? { type: "pattern" as const, pattern: "solid" as const, fgColor: { argb: "FFfafafa" } }
    : { type: "pattern" as const, pattern: "solid" as const, fgColor: { argb: WHITE } };
  for (let c = 1; c <= colCount; c++) {
    const cell = row.getCell(c);
    cell.font = { name: "Calibri", size: 10, color: { argb: SLATE_700 } };
    cell.fill = fill;
    cell.alignment = { vertical: "middle", horizontal: c === 1 ? "left" : "center" };
    borderAll(cell);
  }
}

export function feeStatusStyle(status: string): { fill: string; font: string } {
  switch (status) {
    case "PAID":
      return { fill: GREEN_BG, font: GREEN_TEXT };
    case "PENDING":
    case "PARTIAL":
      return { fill: AMBER_BG, font: AMBER_TEXT };
    case "WAIVED":
      return { fill: SLATE_100, font: SLATE_700 };
    default:
      return { fill: WHITE, font: SLATE_700 };
  }
}

export function attendanceStatusStyle(status: string): { fill: string; font: string } {
  switch (status) {
    case "PRESENT":
      return { fill: GREEN_BG, font: GREEN_TEXT };
    case "ABSENT":
      return { fill: RED_BG, font: RED_TEXT };
    case "LATE":
      return { fill: AMBER_BG, font: AMBER_TEXT };
    case "EXCUSED":
      return { fill: SLATE_100, font: SLATE_700 };
    default:
      return { fill: WHITE, font: SLATE_700 };
  }
}
