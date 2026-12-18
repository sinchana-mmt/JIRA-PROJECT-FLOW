import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { assertCollaborationAccess } from "@/lib/collaboration";
import {
  getMaxUploadSizeBytes,
  validateAttachmentFile,
} from "@/lib/file-validation";
import { prisma } from "@/lib/prisma";
import {
  buildSafeStorageKey,
  deletePrivateFile,
  getStorageStatus,
  savePrivateFile,
} from "@/lib/storage";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const storageStatus = getStorageStatus();
  if (!storageStatus.configured) {
    return NextResponse.json(
      { error: storageStatus.message ?? "Attachment storage is not configured." },
      { status: 503 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid multipart form data." },
      { status: 400 }
    );
  }

  const targetType = String(formData.get("targetType") ?? "");
  const targetId = String(formData.get("targetId") ?? "").trim();
  const file = formData.get("file");

  if (targetType === "project") {
    return NextResponse.json(
      {
        error:
          "Project-level attachments have been disabled. Please attach files to individual tasks or issues.",
      },
      { status: 400 }
    );
  }

  if (
    targetType !== "task" &&
    targetType !== "followup" &&
    targetType !== "issue"
  ) {
    return NextResponse.json(
      { error: "Invalid target type." },
      { status: 400 }
    );
  }

  if (!targetId) {
    return NextResponse.json(
      { error: "Target ID is required." },
      { status: 400 }
    );
  }

  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Please attach a file to upload." },
      { status: 400 }
    );
  }

  const access = await assertCollaborationAccess(user, targetType, targetId);
  if (!access.authorized) {
    return NextResponse.json(
      { error: "You are not authorized to upload files here." },
      { status: 403 }
    );
  }

  const maxBytes = getMaxUploadSizeBytes();
  if (file.size > maxBytes) {
    return NextResponse.json(
      {
        error: `File exceeds maximum allowed size of ${storageStatus.maxUploadMb} MB.`,
      },
      { status: 400 }
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const validation = validateAttachmentFile({
    filename: file.name,
    buffer,
    maxBytes,
  });

  if (!validation.valid) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  const storageKey = buildSafeStorageKey(
    targetType,
    targetId,
    validation.extension
  );

  try {
    await savePrivateFile(storageKey, buffer);
  } catch (error) {
    console.error("Private file write error:", error);
    return NextResponse.json(
      { error: "Unable to save file to storage." },
      { status: 500 }
    );
  }

  try {
    const attachment = await prisma.$transaction(async (tx) => {
      const created = await tx.attachment.create({
        data: {
          filename: validation.sanitizedFilename,
          storageKey,
          mimeType: validation.canonicalMime,
          fileSize: buffer.length,
          uploaderId: user.id,
          projectId: null,
          taskId: targetType === "task" ? targetId : null,
          dailyFollowupId: targetType === "followup" ? targetId : null,
          issueId: targetType === "issue" ? targetId : null,
        },
        select: {
          id: true,
          filename: true,
          mimeType: true,
          fileSize: true,
          createdAt: true,
          uploader: {
            select: { id: true, name: true, email: true, image: true },
          },
        },
      });

      await tx.activity.create({
        data: {
          category: "Attachment uploaded",
          action: `uploaded "${validation.sanitizedFilename}" to ${
            access.label ?? targetType
          }`,
          newValue: validation.sanitizedFilename,
          description: `${validation.canonicalMime} (${Math.max(1, Math.round(buffer.length / 1024))} KB)`,
          actorId: user.id,
          projectId: access.projectId,
          taskId: access.taskId,
          issueId: access.issueId,
        },
      });

      return created;
    });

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

    return NextResponse.json({ attachment }, { status: 201 });
  } catch (error) {
    await deletePrivateFile(storageKey).catch(() => undefined);
    console.error("Attachment DB error:", error);
    return NextResponse.json(
      { error: "Unable to record attachment metadata." },
      { status: 500 }
    );
  }
}
