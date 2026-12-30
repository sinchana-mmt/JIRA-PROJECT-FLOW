import { NextResponse } from "next/server";
import {
  ShareAccessError,
  checkShareRateLimit,
  uploadSharedAttachment,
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
  if (!checkShareRateLimit(`upload:${token.slice(0, 12)}:${ip}`, 20)) {
    return NextResponse.json(
      { error: "Upload rate limit reached. Please try again later." },
      { status: 429 }
    );
  }

  try {
    const form = await request.formData();
    const file = form.get("file");
    const authorName = form.get("authorName");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Choose a file to upload." },
        { status: 400 }
      );
    }

    const attachment = await uploadSharedAttachment(
      token,
      issueId,
      file,
      typeof authorName === "string" ? authorName : undefined
    );
    return NextResponse.json({ ok: true, attachment });
  } catch (err) {
    if (err instanceof ShareAccessError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json(
      { error: "Unable to upload file." },
      { status: 400 }
    );
  }
}
