import { NextResponse } from "next/server";
import {
  ShareAccessError,
  checkShareRateLimit,
  postSharedComment,
} from "@/lib/issueflow-share";

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string; issueId: string }> }
) {
  const { token, issueId } = await context.params;
  const ip = getClientIp(request);
  if (!checkShareRateLimit(`comment:${token.slice(0, 12)}:${ip}`, 30)) {
    return NextResponse.json(
      { error: "Too many comments posted. Please wait a few minutes." },
      { status: 429 }
    );
  }

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const payload = body as { body?: string; authorName?: string };
  try {
    const comment = await postSharedComment(token, issueId, {
      body: String(payload.body ?? ""),
      authorName:
        typeof payload.authorName === "string" ? payload.authorName : undefined,
    });
    return NextResponse.json({ ok: true, comment });
  } catch (err) {
    if (err instanceof ShareAccessError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Unable to post comment." },
      { status: 400 }
    );
  }
}
