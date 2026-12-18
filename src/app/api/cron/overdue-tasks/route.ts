import { timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { detectAndNotifyOverdueTasks } from "@/lib/notifications";

function hasValidCronSecret(request: Request): boolean {
  const configuredSecret = process.env.CRON_SECRET?.trim();
  if (!configuredSecret) {
    return false;
  }

  const authHeader = request.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false;
  }

  const providedSecret = authHeader.slice("Bearer ".length).trim();
  const expectedBuf = Buffer.from(configuredSecret, "utf8");
  const providedBuf = Buffer.from(providedSecret, "utf8");

  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }

  return timingSafeEqual(expectedBuf, providedBuf);
}

/**
 * Trigger idempotent overdue task detection from an external scheduler
 * (Authorization: Bearer <CRON_SECRET>) or an authenticated ADMIN user.
 */
export async function POST(request: Request) {
  if (!hasValidCronSecret(request)) {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 },
      );
    }
    if (user.role !== Role.ADMIN) {
      return NextResponse.json(
        { error: "Only administrators or scheduled cron jobs can run this check." },
        { status: 403 },
      );
    }
  }

  try {
    const result = await detectAndNotifyOverdueTasks();
    return NextResponse.json({
      ok: true,
      ...result,
    });
  } catch (error) {
    console.error("Overdue task cron error:", error);
    return NextResponse.json(
      { error: "Unable to run overdue task check right now." },
      { status: 500 },
    );
  }
}
