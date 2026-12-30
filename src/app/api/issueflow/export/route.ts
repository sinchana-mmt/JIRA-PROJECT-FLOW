import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { exportCustomerIssues } from "@/lib/issueflow";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== Role.ADMIN) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const url = new URL(request.url);
  const sp = url.searchParams;
  const formatParam = sp.get("format");
  const format =
    formatParam === "json" || formatParam === "xlsx" ? formatParam : "csv";

  const rawIds = sp.get("ids");
  const ids = rawIds
    ? rawIds
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean)
    : undefined;

  const exported = await exportCustomerIssues({
    format,
    ids,
    filters: {
      q: sp.get("q") ?? undefined,
      customerId: sp.get("customerId") ?? undefined,
      branchId: sp.get("branchId") ?? undefined,
      status: sp.get("status") ?? undefined,
      priority: sp.get("priority") ?? undefined,
      assigneeId: sp.get("assigneeId") ?? undefined,
      archived:
        sp.get("archived") === "archived" || sp.get("archived") === "all"
          ? (sp.get("archived") as "archived" | "all")
          : "active",
    },
  });

  return new Response(new Uint8Array(exported.body), {
    headers: {
      "Content-Type": exported.contentType,
      "Content-Disposition": `attachment; filename="${exported.filename}"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
