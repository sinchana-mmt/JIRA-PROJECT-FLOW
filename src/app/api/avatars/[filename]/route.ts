import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { AVATAR_FILENAME_PATTERN, readAvatarFile } from "@/lib/storage";

export async function GET(
  _request: Request,
  context: { params: Promise<{ filename: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  const { filename } = await context.params;
  if (!AVATAR_FILENAME_PATTERN.test(filename)) {
    return NextResponse.json(
      { error: "Invalid profile picture reference." },
      { status: 400 }
    );
  }

  try {
    const buffer = await readAvatarFile(filename);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "image/jpeg",
        "Content-Length": String(buffer.length),
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "sandbox",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Profile picture not found." },
      { status: 404 }
    );
  }
}
