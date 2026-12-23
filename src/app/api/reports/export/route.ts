import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { getAdminReportsData } from "@/lib/reports";
import { buildReportCsv, buildReportPdf } from "@/lib/report-export";

const exportQuerySchema = z.object({
  format: z.enum(["csv", "pdf"]),
  range: z.enum(["7d", "30d", "90d", "custom"]).optional(),
  from: z.string().trim().optional(),
  to: z.string().trim().optional(),
  employeeId: z.string().trim().optional(),
  projectId: z.string().trim().optional(),
  customerId: z.string().trim().optional(),
  branchId: z.string().trim().optional(),
});

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 },
    );
  }

  if (user.role !== Role.ADMIN) {
    return NextResponse.json(
      { error: "Only administrators can export organization reports." },
      { status: 403 },
    );
  }

  const { searchParams } = new URL(request.url);
  const parsed = exportQuerySchema.safeParse({
    format: searchParams.get("format") ?? "csv",
    range: searchParams.get("range") ?? undefined,
    from: searchParams.get("from") ?? undefined,
    to: searchParams.get("to") ?? undefined,
    employeeId: searchParams.get("employeeId") ?? undefined,
    projectId: searchParams.get("projectId") ?? undefined,
    customerId: searchParams.get("customerId") ?? undefined,
    branchId: searchParams.get("branchId") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Invalid export query parameters.",
      },
      { status: 400 },
    );
  }

  const { format, range, from, to, employeeId, projectId, customerId, branchId } =
    parsed.data;
  try {
    const report = await getAdminReportsData({
      range,
      from,
      to,
      employeeId,
      projectId,
      customerId,
      branchId,
    });

    const dateStamp = report.range.to;

    if (format === "csv") {
      const csvContent = buildReportCsv(report);
      return new NextResponse(csvContent, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="projectflow-report-${dateStamp}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const pdfBytes = buildReportPdf(report);
    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="projectflow-report-${dateStamp}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Report export error:", error);
    return NextResponse.json(
      { error: "Unable to export report right now. Please try again." },
      { status: 500 },
    );
  }
}
