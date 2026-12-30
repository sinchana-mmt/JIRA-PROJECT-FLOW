import { NextResponse } from "next/server";
import {
  ShareAccessError,
  checkShareRateLimit,
  verifyShareVisitor,
} from "@/lib/issueflow-share";
import { verifyShareVisitorSchema } from "@/lib/validations/issueflow";

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const ip = getClientIp(request);
  if (!checkShareRateLimit(`verify:${token.slice(0, 12)}:${ip}`, 10)) {
    return NextResponse.json(
      { error: "Too many verification attempts. Please try again later." },
      { status: 429 }
    );
  }

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const parsed = verifyShareVisitorSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid verification details." },
      { status: 400 }
    );
  }

  try {
    const verified = await verifyShareVisitor(token, parsed.data);
    const response = NextResponse.json({ ok: true });
    const secure = (process.env.AUTH_URL ?? "").startsWith("https://");
    response.cookies.set(verified.cookieName, verified.cookieValue, {
      httpOnly: true,
      sameSite: "lax",
      secure,
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return response;
  } catch (err) {
    if (err instanceof ShareAccessError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Unable to verify link access." },
      { status: 403 }
    );
  }
}
