import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { saveCustomerIssueAttachmentRecord } from "@/lib/issueflow";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const form = await request.formData();
    const issueId = String(form.get("issueId") ?? "").trim();
    const file = form.get("file");
    const shareable = form.get("shareable") === "true";

    if (!issueId || !(file instanceof File)) {
      return NextResponse.json(
        { error: "Issue ID and file are required." },
        { status: 400 }
      );
    }

    const attachment = await saveCustomerIssueAttachmentRecord(
      user,
      issueId,
      file,
      shareable
    );
    return NextResponse.json({ ok: true, attachment });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed." },
      { status: 400 }
    );
  }
}
