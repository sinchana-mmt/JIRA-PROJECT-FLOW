import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { importCustomerIssuesFromXlsx } from "@/lib/issueflow";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role !== Role.ADMIN) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const form = await request.formData();
    const customerId = String(form.get("customerId") ?? "").trim();
    const dryRun = form.get("dryRun") === "true";
    const file = form.get("file");

    if (!customerId || !(file instanceof File)) {
      return NextResponse.json(
        { error: "Customer and .xlsx file are required." },
        { status: 400 }
      );
    }

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Excel import file must be 5 MB or smaller." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await importCustomerIssuesFromXlsx({
      actor: user,
      customerId,
      buffer,
      dryRun,
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Import failed." },
      { status: 400 }
    );
  }
}
