import { NextResponse } from "next/server";
import { isPreviewableMime, sanitizeFilename } from "@/lib/file-validation";
import { ShareAccessError, readSharedAttachment } from "@/lib/issueflow-share";

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string; id: string }> }
) {
  const { token, id } = await context.params;
  try {
    const { file, bytes } = await readSharedAttachment(token, id);
    const disposition = isPreviewableMime(file.mimeType)
      ? "inline"
      : "attachment";
    const safeName = sanitizeFilename(file.fileName);
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": file.mimeType,
        "Content-Disposition": `${disposition}; filename="${safeName}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    if (err instanceof ShareAccessError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}
