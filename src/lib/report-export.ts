import type { AdminReportsData } from "@/lib/reports-types";

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) {
    return "";
  }
  let text = String(value);
  // Mitigate CSV formula injection in spreadsheet tools
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

/**
 * Generates a structured RFC-4180 CSV export using exact filtered report records.
 */
export function buildReportCsv(report: AdminReportsData): string {
  const headers = [
    "Section",
    "Name",
    "Status / Email",
    "Projects / Assigned Tasks",
    "Completed Tasks",
    "Pending Tasks",
    "In-Progress Tasks",
    "Overdue Tasks",
    "High-Priority Tasks",
    "Completion / Open Load %",
    "Deadline",
    "Date Range",
  ];

  const rangeText = `${report.range.from} to ${report.range.to}`;
  const rows: Array<Array<string | number | null>> = [
    [
      "Summary",
      "Organization Totals",
      `${report.summary.activeProjects} Active / ${report.summary.completedProjects} Completed / ${report.summary.totalProjects} Projects`,
      report.summary.totalTasks,
      report.summary.completedTasks,
      report.summary.pendingTasks,
      report.summary.inProgressTasks,
      report.summary.overdueTasks,
      "",
      `${report.summary.taskCompletionRate}%`,
      "",
      rangeText,
    ],
  ];

  for (const project of report.projectPerformance) {
    rows.push([
      "Project Performance",
      project.projectName,
      project.status,
      project.totalTasks,
      project.completedTasks,
      project.pendingTasks,
      "",
      project.overdueTasks,
      "",
      `${project.completionPercentage}%`,
      project.deadline ?? "No deadline",
      rangeText,
    ]);
  }

  for (const emp of report.employeeWorkload) {
    rows.push([
      "Employee Workload",
      emp.employeeName,
      `${emp.isActive ? "Active" : "Inactive"} (${emp.employeeEmail})`,
      emp.assignedTasks,
      emp.completedTasks,
      emp.pendingTasks,
      emp.inProgressTasks,
      emp.overdueTasks,
      emp.highPriorityTasks,
      `${emp.workloadSharePercent}% (${emp.workloadLevel})`,
      "",
      rangeText,
    ]);
  }

  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];

  // UTF-8 BOM helps Excel open UTF-8 cleanly
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

function sanitizePdfText(value: string): string {
  return value
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[^\x20-\x7E]/g, "?")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function truncateText(value: string, maxLen: number): string {
  if (value.length <= maxLen) return value;
  return `${value.slice(0, Math.max(0, maxLen - 3))}...`;
}

class PdfDocumentBuilder {
  private readonly pageWidth = 595.28;
  private readonly pageHeight = 841.89;
  private readonly margin = 40;
  private pages: string[][] = [];
  private y = 800;

  constructor() {
    this.addPage();
  }

  addPage() {
    this.pages.push([]);
    this.y = this.pageHeight - this.margin;
  }

  ensureSpace(neededHeight: number) {
    if (this.y - neededHeight < this.margin + 24) {
      this.addPage();
    }
  }

  get currentY(): number {
    return this.y;
  }

  set currentY(nextY: number) {
    this.y = nextY;
  }

  get contentWidth(): number {
    return this.pageWidth - this.margin * 2;
  }

  get left(): number {
    return this.margin;
  }

  private push(cmd: string) {
    this.pages[this.pages.length - 1].push(cmd);
  }

  drawRect(
    x: number,
    y: number,
    w: number,
    h: number,
    rgb: [number, number, number],
  ) {
    const [r, g, b] = rgb;
    this.push(
      `${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`,
    );
  }

  drawLine(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    rgb: [number, number, number] = [0.88, 0.9, 0.94],
    lineWidth = 0.75,
  ) {
    const [r, g, b] = rgb;
    this.push(
      `${lineWidth.toFixed(2)} w ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} RG ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`,
    );
  }

  drawText(
    text: string,
    x: number,
    y: number,
    options: {
      font?: "F1" | "F2";
      size?: number;
      rgb?: [number, number, number];
    } = {},
  ) {
    const font = options.font ?? "F1";
    const size = options.size ?? 10;
    const [r, g, b] = options.rgb ?? [0.06, 0.09, 0.16];
    this.push(
      `BT /${font} ${size} Tf ${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg ${x.toFixed(2)} ${y.toFixed(2)} Td (${sanitizePdfText(text)}) Tj ET`,
    );
  }

  drawSectionTitle(title: string) {
    this.ensureSpace(34);
    this.y -= 10;
    this.drawText(title, this.left, this.y, {
      font: "F2",
      size: 12,
      rgb: [0.12, 0.16, 0.25],
    });
    this.y -= 6;
    this.drawLine(
      this.left,
      this.y,
      this.left + this.contentWidth,
      this.y,
      [0.82, 0.85, 0.92],
      1,
    );
    this.y -= 14;
  }

  toUint8Array(): Uint8Array {
    // Object 1: Catalog, 2: Pages, 3: Helvetica, 4: Helvetica-Bold,
    // 5..: pairs of (Page, ContentStream)
    const objects: string[] = [];
    const totalPages = this.pages.length;
    const pageObjNums: number[] = [];

    for (let i = 0; i < totalPages; i++) {
      pageObjNums.push(5 + i * 2);
    }

    objects.push("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
    objects.push(
      `2 0 obj\n<< /Type /Pages /Kids [${pageObjNums
        .map((n) => `${n} 0 R`)
        .join(" ")}] /Count ${totalPages} >>\nendobj\n`,
    );
    objects.push(
      "3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    );
    objects.push(
      "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n",
    );

    for (let i = 0; i < totalPages; i++) {
      const pageObj = 5 + i * 2;
      const streamObj = pageObj + 1;
      const commands = this.pages[i];
      // Add subtle footer page number
      const footer = `BT /F1 8 Tf 0.45 0.50 0.58 rg ${this.left.toFixed(2)} 24.00 Td (ProjectFlow Analytics Report - Page ${i + 1} of ${totalPages}) Tj ET`;
      const streamBody = [...commands, footer].join("\n");
      const streamLength = Buffer.byteLength(streamBody, "latin1");

      objects.push(
        `${pageObj} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${this.pageWidth.toFixed(2)} ${this.pageHeight.toFixed(2)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${streamObj} 0 R >>\nendobj\n`,
      );
      objects.push(
        `${streamObj} 0 obj\n<< /Length ${streamLength} >>\nstream\n${streamBody}\nendstream\nendobj\n`,
      );
    }

    const header = "%PDF-1.4\n";
    const offsets: number[] = [0];
    let currentOffset = Buffer.byteLength(header, "latin1");

    for (const obj of objects) {
      offsets.push(currentOffset);
      currentOffset += Buffer.byteLength(obj, "latin1");
    }

    const xrefStart = currentOffset;
    const xrefLines = [
      `xref\n0 ${objects.length + 1}\n`,
      "0000000000 65535 f \n",
      ...offsets.slice(1).map((off) => `${String(off).padStart(10, "0")} 00000 n \n`),
    ];
    const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

    const fullString = header + objects.join("") + xrefLines.join("") + trailer;
    return Uint8Array.from(Buffer.from(fullString, "latin1"));
  }
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return [0.31, 0.27, 0.9];
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return [r, g, b];
}

/**
 * Builds a structured multi-section PDF report containing metadata, summary KPIs,
 * vector progress/distribution bar charts, Project Performance, and Employee Workload.
 */
export function buildReportPdf(report: AdminReportsData): Uint8Array {
  const doc = new PdfDocumentBuilder();

  // Header Banner (Warm Charcoal #211C17 with subtle Gold #D6AD59 accent rule)
  doc.drawRect(doc.left, doc.currentY - 56, doc.contentWidth, 64, [0.129, 0.11, 0.09]);
  doc.drawRect(doc.left, doc.currentY - 58, doc.contentWidth, 2, [0.839, 0.678, 0.349]);
  doc.drawText("ProjectFlow - Workload & Analytics Report", doc.left + 16, doc.currentY - 22, {
    font: "F2",
    size: 16,
    rgb: [0.984, 0.973, 0.949],
  });
  doc.drawText(
    `Date Range: ${report.range.label} (${report.range.from} to ${report.range.to})`,
    doc.left + 16,
    doc.currentY - 40,
    { font: "F1", size: 9.5, rgb: [0.914, 0.886, 0.843] },
  );
  doc.drawText(
    `Generated: ${report.generatedAt.replace("T", " ").slice(0, 19)} UTC`,
    doc.left + 335,
    doc.currentY - 40,
    { font: "F1", size: 9, rgb: [0.914, 0.886, 0.843] },
  );

  doc.currentY -= 72;

  const filterParts: string[] = [];
  if (report.filters.employeeName) {
    filterParts.push(`Employee: ${report.filters.employeeName}`);
  }
  if (report.filters.projectName) {
    filterParts.push(`Project: ${report.filters.projectName}`);
  }
  doc.drawText(
    filterParts.length > 0
      ? `Active Filters: ${filterParts.join(" | ")}`
      : "Active Filters: Organization-wide (All Employees & Projects)",
    doc.left,
    doc.currentY,
    { font: "F1", size: 9, rgb: [0.35, 0.4, 0.48] },
  );
  doc.currentY -= 14;

  // Section 1: Summary Metrics
  doc.drawSectionTitle("Executive Summary Metrics");
  const kpis = [
    ["Total Projects", String(report.summary.totalProjects)],
    ["Active Projects", String(report.summary.activeProjects)],
    ["Completed Projects", String(report.summary.completedProjects)],
    ["Total Tasks", String(report.summary.totalTasks)],
    ["Completed Tasks", String(report.summary.completedTasks)],
    ["Pending Tasks", String(report.summary.pendingTasks)],
    ["In-Progress Tasks", String(report.summary.inProgressTasks)],
    ["Overdue Tasks", String(report.summary.overdueTasks)],
    ["Task Completion Rate", `${report.summary.taskCompletionRate}%`],
  ];

  const colW = doc.contentWidth / 3;
  for (let i = 0; i < kpis.length; i += 3) {
    doc.ensureSpace(44);
    for (let c = 0; c < 3 && i + c < kpis.length; c++) {
      const [label, val] = kpis[i + c];
      const boxX = doc.left + c * colW;
      doc.drawRect(boxX, doc.currentY - 32, colW - 8, 36, [0.97, 0.98, 0.99]);
      doc.drawText(label, boxX + 10, doc.currentY - 12, {
        font: "F1",
        size: 8.5,
        rgb: [0.4, 0.45, 0.55],
      });
      doc.drawText(val, boxX + 10, doc.currentY - 26, {
        font: "F2",
        size: 13,
        rgb: [0.07, 0.1, 0.18],
      });
    }
    doc.currentY -= 44;
  }

  // Section 2: Visual Distribution Charts (Status & Priority)
  doc.drawSectionTitle("Task Breakdown Charts (Status & Priority)");
  const totalDistTasks = Math.max(1, report.summary.totalTasks);
  const barMaxWidth = 140;
  doc.ensureSpace(90);
  const chartStartY = doc.currentY;

  doc.drawText("Tasks by Status", doc.left, chartStartY, {
    font: "F2",
    size: 9.5,
    rgb: [0.2, 0.25, 0.35],
  });
  doc.drawText("Tasks by Priority", doc.left + 265, chartStartY, {
    font: "F2",
    size: 9.5,
    rgb: [0.2, 0.25, 0.35],
  });

  report.tasksByStatus.forEach((item, idx) => {
    const rowY = chartStartY - 16 - idx * 17;
    const fillW = (item.count / totalDistTasks) * barMaxWidth;
    doc.drawText(item.label, doc.left, rowY, { size: 8.5 });
    doc.drawRect(doc.left + 70, rowY - 2, barMaxWidth, 9, [0.93, 0.95, 0.97]);
    if (fillW > 0) {
      doc.drawRect(doc.left + 70, rowY - 2, fillW, 9, hexToRgbTuple(item.color));
    }
    doc.drawText(String(item.count), doc.left + 218, rowY, {
      font: "F2",
      size: 8.5,
    });
  });

  report.tasksByPriority.forEach((item, idx) => {
    const rowY = chartStartY - 16 - idx * 17;
    const fillW = (item.count / totalDistTasks) * barMaxWidth;
    const rightX = doc.left + 265;
    doc.drawText(item.label, rightX, rowY, { size: 8.5 });
    doc.drawRect(rightX + 60, rowY - 2, barMaxWidth, 9, [0.93, 0.95, 0.97]);
    if (fillW > 0) {
      doc.drawRect(rightX + 60, rowY - 2, fillW, 9, hexToRgbTuple(item.color));
    }
    doc.drawText(String(item.count), rightX + 208, rowY, {
      font: "F2",
      size: 8.5,
    });
  });

  doc.currentY = chartStartY - 88;

  // Section 3: Project Performance Table
  doc.drawSectionTitle("Project Performance & Completion");
  if (report.projectPerformance.length === 0) {
    doc.ensureSpace(24);
    doc.drawText("No projects matched the selected date range and filters.", doc.left, doc.currentY, {
      size: 9,
      rgb: [0.45, 0.5, 0.58],
    });
    doc.currentY -= 20;
  } else {
    doc.ensureSpace(26);
    doc.drawRect(doc.left, doc.currentY - 14, doc.contentWidth, 18, [0.94, 0.96, 0.99]);
    const pCols = [0, 165, 235, 275, 315, 360, 410, 460];
    const pHeaders = ["Project", "Status", "Total", "Done", "Pend", "Overdue", "Rate", "Deadline"];
    pHeaders.forEach((h, idx) => {
      doc.drawText(h, doc.left + pCols[idx] + 4, doc.currentY - 9, {
        font: "F2",
        size: 8,
        rgb: [0.25, 0.3, 0.4],
      });
    });
    doc.currentY -= 22;

    for (const proj of report.projectPerformance) {
      doc.ensureSpace(18);
      const vals = [
        truncateText(proj.projectName, 28),
        proj.status.replaceAll("_", " "),
        String(proj.totalTasks),
        String(proj.completedTasks),
        String(proj.pendingTasks),
        String(proj.overdueTasks),
        `${proj.completionPercentage}%`,
        proj.deadline ?? "None",
      ];
      vals.forEach((v, idx) => {
        doc.drawText(v, doc.left + pCols[idx] + 4, doc.currentY - 8, {
          size: 8,
        });
      });
      doc.drawLine(
        doc.left,
        doc.currentY - 13,
        doc.left + doc.contentWidth,
        doc.currentY - 13,
        [0.93, 0.94, 0.96],
        0.5,
      );
      doc.currentY -= 17;
    }
  }

  // Section 4: Employee Workload Table
  doc.drawSectionTitle("Employee Workload Distribution");
  doc.ensureSpace(22);
  doc.drawText(
    "Metric note: Open Load % is an employee's share of total open tasks; task counts do not measure productivity.",
    doc.left,
    doc.currentY,
    { font: "F1", size: 8, rgb: [0.42, 0.47, 0.55] },
  );
  doc.currentY -= 14;

  if (report.employeeWorkload.length === 0) {
    doc.ensureSpace(24);
    doc.drawText("No employees matched the selected filters.", doc.left, doc.currentY, {
      size: 9,
      rgb: [0.45, 0.5, 0.58],
    });
    doc.currentY -= 20;
  } else {
    doc.ensureSpace(26);
    doc.drawRect(doc.left, doc.currentY - 14, doc.contentWidth, 18, [0.94, 0.96, 0.99]);
    const eCols = [0, 145, 195, 240, 285, 335, 385, 440];
    const eHeaders = ["Employee", "Assign", "Done", "Pend", "InProg", "Overdue", "HighPri", "Open Load"];
    eHeaders.forEach((h, idx) => {
      doc.drawText(h, doc.left + eCols[idx] + 4, doc.currentY - 9, {
        font: "F2",
        size: 8,
        rgb: [0.25, 0.3, 0.4],
      });
    });
    doc.currentY -= 22;

    for (const emp of report.employeeWorkload) {
      doc.ensureSpace(18);
      const vals = [
        truncateText(emp.employeeName, 24),
        String(emp.assignedTasks),
        String(emp.completedTasks),
        String(emp.pendingTasks),
        String(emp.inProgressTasks),
        String(emp.overdueTasks),
        String(emp.highPriorityTasks),
        `${emp.workloadSharePercent}% (${emp.workloadLevel})`,
      ];
      vals.forEach((v, idx) => {
        doc.drawText(v, doc.left + eCols[idx] + 4, doc.currentY - 8, {
          size: 8,
        });
      });
      doc.drawLine(
        doc.left,
        doc.currentY - 13,
        doc.left + doc.contentWidth,
        doc.currentY - 13,
        [0.93, 0.94, 0.96],
        0.5,
      );
      doc.currentY -= 17;
    }
  }

  return doc.toUint8Array();
}
