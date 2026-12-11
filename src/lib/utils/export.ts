"use client";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

export interface ExportColumn {
  header: string;
  key: string;
}

export function exportToExcel(
  filename: string,
  sheetName: string,
  columns: ExportColumn[],
  rows: Record<string, unknown>[]
) {
  const formattedRows = rows.map((row) => {
    const out: Record<string, unknown> = {};
    for (const col of columns) {
      out[col.header] = row[col.key] ?? "";
    }
    return out;
  });

  const worksheet = XLSX.utils.json_to_sheet(formattedRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, `${filename}.xlsx`);
}

export function exportToPdf(options: {
  filename: string;
  title: string;
  subtitle?: string;
  columns: ExportColumn[];
  rows: Record<string, unknown>[];
  summary?: string[];
}) {
  const { filename, title, subtitle, columns, rows, summary } = options;
  const doc = new jsPDF({ orientation: columns.length > 6 ? "landscape" : "portrait" });

  // Deep Navy Header Band
  doc.setFillColor(11, 31, 75);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 28, "F");

  // Golden Accent Line
  doc.setFillColor(245, 180, 0);
  doc.rect(0, 28, doc.internal.pageSize.getWidth(), 2, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text("D.A.V Inter College", 14, 13);

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(title, 14, 21);

  if (subtitle) {
    doc.setTextColor(71, 85, 105);
    doc.setFontSize(9.5);
    doc.text(subtitle, 14, 38);
  }

  let startY = subtitle ? 44 : 38;
  if (summary && summary.length > 0) {
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(summary.join("   |   "), 14, startY);
    startY += 6;
  }

  autoTable(doc, {
    startY,
    head: [columns.map((c) => c.header)],
    body: rows.map((r) => columns.map((c) => String(r[c.key] ?? "-"))),
    styles: {
      fontSize: 8.5,
      cellPadding: 3,
      textColor: [15, 23, 42],
    },
    headStyles: {
      fillColor: [11, 31, 75],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
  });

  doc.save(`${filename}.pdf`);
}

export async function parseSpreadsheetFile(file: File): Promise<Record<string, string>[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const firstSheet = workbook.SheetNames[0];
  if (!firstSheet) return [];
  const sheet = workbook.Sheets[firstSheet];
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
  return raw.map((row) => {
    const clean: Record<string, string> = {};
    for (const [k, v] of Object.entries(row)) {
      clean[k.trim().toLowerCase().replace(/\s+/g, "_")] = String(v ?? "").trim();
    }
    return clean;
  });
}
