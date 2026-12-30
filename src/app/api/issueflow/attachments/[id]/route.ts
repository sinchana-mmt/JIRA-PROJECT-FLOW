import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { isPreviewableMime, sanitizeFilename } from "@/lib/file-validation";
import {
  deleteCustomerIssueAttachmentRecord,
  readCustomerIssueAttachmentRecord,
} from "@/lib/issueflow";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  try {
    const found = await readCustomerIssueAttachmentRecord(id);
    if (!found) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    const disposition = isPreviewableMime(found.row.mimeType)
      ? "inline"
      : "attachment";
    const safeName = sanitizeFilename(found.row.fileName);
    return new Response(new Uint8Array(found.bytes), {
      headers: {
        "Content-Type": found.row.mimeType,
        "Content-Disposition": `${disposition}; filename="${safeName}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  try {
    await deleteCustomerIssueAttachmentRecord(user, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Delete failed." },
      { status: 403 }
    );
  }
}
