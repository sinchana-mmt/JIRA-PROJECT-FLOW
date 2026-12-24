import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { getExternalSystemPublicStatus } from "@/lib/env";
import {
  externalIssueRequestSchema,
  invokeExternalIssueSystem,
} from "@/lib/external-issues";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  if (user.role !== Role.ADMIN && user.role !== Role.EMPLOYEE) {
    return NextResponse.json(
      { error: "Access denied for this role." },
      { status: 403 }
    );
  }

  return NextResponse.json({
    status: getExternalSystemPublicStatus(),
    viewerRole: user.role,
  });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  if (user.role !== Role.ADMIN && user.role !== Role.EMPLOYEE) {
    return NextResponse.json(
      { error: "You do not have permission to access this integration." },
      { status: 403 }
    );
  }

  let body: unknown = {};
  try {
    const rawText = await request.text();
    body = rawText.trim() ? JSON.parse(rawText) : {};
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = externalIssueRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          "Invalid integration request payload.",
      },
      { status: 400 }
    );
  }

  const result = await invokeExternalIssueSystem({
    user: {
      id: user.id,
      role: user.role,
      email: user.email,
      name: user.name,
    },
    action: parsed.data.action,
    idempotencyKey: parsed.data.idempotencyKey,
  });

  return NextResponse.json(result, { status: result.httpStatus });
}
