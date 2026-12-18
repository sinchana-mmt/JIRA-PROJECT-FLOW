import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { Role } from "@prisma/client";
import { getCurrentUser } from "@/lib/auth";
import { assertCollaborationAccess } from "@/lib/collaboration";
import { isPreviewableMime } from "@/lib/file-validation";
import { prisma } from "@/lib/prisma";
import { deletePrivateFile, readPrivateFile } from "@/lib/storage";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { id } = await context.params;
  const attachment = await prisma.attachment.findUnique({
    where: { id },
    select: {
      id: true,
      filename: true,
      storageKey: true,
      mimeType: true,
      fileSize: true,
      projectId: true,
      taskId: true,
      dailyFollowupId: true,
      issueId: true,
    },
  });

  if (!attachment) {
    return NextResponse.json({ error: "Attachment not found." }, { status: 404 });
  }

  const targetType = attachment.issueId
    ? "issue"
    : attachment.dailyFollowupId
      ? "followup"
      : attachment.taskId
        ? "task"
        : "project";
  const targetId =
    attachment.issueId ??
    attachment.dailyFollowupId ??
    attachment.taskId ??
    attachment.projectId ??
    "";

  const access = await assertCollaborationAccess(user, targetType, targetId);
  if (!access.authorized) {
    return NextResponse.json(
      { error: "You are not authorized to access this attachment." },
      { status: 403 }
    );
  }

  try {
    const fileBuffer = await readPrivateFile(attachment.storageKey);
    const { searchParams } = new URL(request.url);
    const wantsPreview = searchParams.get("preview") === "1";
    const disposition =
      wantsPreview && isPreviewableMime(attachment.mimeType)
        ? "inline"
        : "attachment";

    const encodedFilename = encodeURIComponent(attachment.filename);
    const safeAsciiFilename = attachment.filename.replace(/["\r\n\\]/g, "_");
    const responseHeaders: Record<string, string> = {
      "Content-Type": attachment.mimeType,
      "Content-Length": String(fileBuffer.length),
      "Content-Disposition": `${disposition}; filename="${safeAsciiFilename}"; filename*=UTF-8''${encodedFilename}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    };

    if (disposition === "inline") {
      responseHeaders["Content-Security-Policy"] = "sandbox";
    }

    return new NextResponse(new Uint8Array(fileBuffer), {
      status: 200,
      headers: responseHeaders,
    });
  } catch (error) {
    console.error("Read attachment error:", error);
    return NextResponse.json(
      { error: "Attachment file is missing or storage is not configured." },
      { status: 404 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { id } = await context.params;
  const attachment = await prisma.attachment.findUnique({
    where: { id },
    select: {
      id: true,
      filename: true,
      storageKey: true,
      uploaderId: true,
      projectId: true,
      taskId: true,
      dailyFollowupId: true,
      issueId: true,
    },
  });

  if (!attachment) {
    return NextResponse.json({ error: "Attachment not found." }, { status: 404 });
  }

  const targetType = attachment.issueId
    ? "issue"
    : attachment.dailyFollowupId
      ? "followup"
      : attachment.taskId
        ? "task"
        : "project";
  const targetId =
    attachment.issueId ??
    attachment.dailyFollowupId ??
    attachment.taskId ??
    attachment.projectId ??
    "";

  const access = await assertCollaborationAccess(user, targetType, targetId);
  if (!access.authorized) {
    return NextResponse.json(
      { error: "You are not authorized to access this attachment." },
      { status: 403 }
    );
  }

  if (user.role !== Role.ADMIN && attachment.uploaderId !== user.id) {
    return NextResponse.json(
      { error: "You can only delete attachments you uploaded." },
      { status: 403 }
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.attachment.delete({ where: { id: attachment.id } });

    await tx.activity.create({
      data: {
        category: "Attachment deleted",
        action: `deleted attachment "${attachment.filename}"`,
        actorId: user.id,
        projectId: access.projectId,
        taskId: access.taskId,
      },
    });
  });

  await deletePrivateFile(attachment.storageKey).catch(() => undefined);

  if (access.dailyFollowupId) {
    revalidatePath("/employee/daily-followup");
    revalidatePath("/admin/daily-followups");
    revalidatePath(`/admin/daily-followups/${access.dailyFollowupId}`);
  }
  if (access.issueId) {
    revalidatePath("/employee/issues");
    revalidatePath("/admin/issues");
    revalidatePath(`/employee/issues/${access.issueId}`);
    revalidatePath(`/admin/issues/${access.issueId}`);
    if (access.issueTicketKey) {
      revalidatePath(`/employee/issues/${access.issueTicketKey}`);
      revalidatePath(`/admin/issues/${access.issueTicketKey}`);
    }
  }
  if (access.projectId) {
    revalidatePath(`/admin/projects/${access.projectId}`);
    revalidatePath(`/employee/projects/${access.projectId}`);
  }
  if (access.taskId) {
    revalidatePath(`/admin/tasks/${access.taskId}`);
    revalidatePath(`/employee/tasks/${access.taskId}`);
  }

  return NextResponse.json({ success: true });
}
