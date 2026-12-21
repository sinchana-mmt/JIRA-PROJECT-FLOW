"use server";

import { revalidatePath } from "next/cache";
import { NotificationPriority, NotificationType, Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import {
  assertCollaborationAccess,
  type CollaborationTargetType,
} from "@/lib/collaboration";
import { getActiveAdminIds, notifyUsers } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import {
  createCommentSchema,
  deleteCommentSchema,
  editCommentSchema,
} from "@/lib/validations/comment";

export interface CommentActionState {
  success?: boolean;
  error?: string;
}

function revalidateCollaborationPaths(
  projectId?: string,
  taskId?: string
) {
  revalidatePath("/admin", "layout");
  revalidatePath("/employee", "layout");
  revalidatePath("/admin/tasks");
  revalidatePath("/employee/tasks");
  revalidatePath("/admin/notifications");
  revalidatePath("/employee/notifications");
  if (projectId) {
    revalidatePath(`/admin/projects/${projectId}`);
    revalidatePath(`/employee/projects/${projectId}`);
  }
  if (taskId) {
    revalidatePath(`/admin/tasks/${taskId}`);
    revalidatePath(`/employee/tasks/${taskId}`);
  }
}

/**
 * Adds a top-level comment or threaded reply on an authorized project or task.
 */
export async function createCommentAction(
  _prevState: CommentActionState,
  formData: FormData
): Promise<CommentActionState> {
  const user = await requireAuth();

  const rawNotifyIds = formData
    .getAll("notifyUserIds")
    .map((v) => String(v))
    .filter(Boolean);

  const parsed = createCommentSchema.safeParse({
    targetType: formData.get("targetType"),
    targetId: formData.get("targetId"),
    parentId: formData.get("parentId") ?? "",
    content: formData.get("content"),
    notifyUserIds: rawNotifyIds,
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid comment.",
    };
  }

  const { targetType, targetId, parentId, content, notifyUserIds } =
    parsed.data;

  if (targetType === "project" && user.role !== Role.ADMIN) {
    return {
      error: "Only administrators can post project comments.",
    };
  }

  const access = await assertCollaborationAccess(user, targetType, targetId);
  if (!access.authorized) {
    return { error: "You are not authorized to comment here." };
  }

  let resolvedParentId: string | null = null;
  let parentAuthorId: string | null = null;
  if (parentId) {
    if (targetType === "project") {
      const parent = await prisma.projectComment.findFirst({
        where: { id: parentId, projectId: targetId },
        select: { id: true, parentId: true, authorId: true },
      });
      if (!parent) {
        return { error: "Parent comment not found in this project." };
      }
      resolvedParentId = parent.parentId ?? parent.id;
      parentAuthorId = parent.authorId;
    } else {
      const parent = await prisma.taskComment.findFirst({
        where: { id: parentId, taskId: targetId },
        select: { id: true, parentId: true, authorId: true },
      });
      if (!parent) {
        return { error: "Parent comment not found in this task." };
      }
      resolvedParentId = parent.parentId ?? parent.id;
      parentAuthorId = parent.authorId;
    }
  }

  await prisma.$transaction(async (tx) => {
    if (targetType === "project") {
      await tx.projectComment.create({
        data: {
          projectId: targetId,
          authorId: user.id,
          parentId: resolvedParentId,
          content,
        },
      });
    } else {
      await tx.taskComment.create({
        data: {
          taskId: targetId,
          authorId: user.id,
          parentId: resolvedParentId,
          content,
        },
      });
    }

    await tx.activity.create({
      data: {
        category: "Comment added",
        action: resolvedParentId
          ? `replied on ${access.label ?? targetType}`
          : `commented on ${access.label ?? targetType}`,
        description: content.length > 180 ? `${content.slice(0, 177)}...` : content,
        actorId: user.id,
        projectId: access.projectId,
        taskId: access.taskId,
        issueId: access.issueId,
      },
    });

    const targetLabel = access.label ?? targetType;
    const actorName = user.name ?? user.email;

    if (targetType === "project" && access.projectId) {
      const projectRecord = await tx.project.findUnique({
        where: { id: access.projectId },
        select: {
          members: {
            where: {
              user: {
                isActive: true,
                deletedAt: null,
              },
            },
            select: { userId: true },
          },
        },
      });

      const validProjectMemberSet = new Set(
        projectRecord?.members.map((m) => m.userId) ?? []
      );
      const selectedRecipients = notifyUserIds.filter((id) =>
        validProjectMemberSet.has(id)
      );

      if (selectedRecipients.length > 0) {
        await notifyUsers({
          db: tx,
          recipientIds: selectedRecipients,
          actorId: user.id,
          title: `New project comment on ${targetLabel}`,
          message: `${actorName} posted a comment on project "${targetLabel}": ${content.slice(0, 140)}${content.length > 140 ? "..." : ""}`,
          type: NotificationType.COMMENT_ADDED,
          priority: NotificationPriority.LOW,
          projectId: access.projectId,
        });
      }
      return;
    }

    const adminIds = await getActiveAdminIds(tx);
    const stakeholderIds = new Set<string>(adminIds);
    let taskNameForPreview = targetLabel;

    if (targetType === "task" && access.taskId) {
      const taskRecord = await tx.task.findUnique({
        where: { id: access.taskId },
        select: {
          title: true,
          assigneeId: true,
          createdById: true,
          project: {
            select: {
              members: {
                where: {
                  user: {
                    isActive: true,
                    deletedAt: null,
                  },
                },
                select: { userId: true },
              },
            },
          },
        },
      });
      if (taskRecord) {
        taskNameForPreview = `${targetLabel} (${taskRecord.title})`;
        if (taskRecord.assigneeId) stakeholderIds.add(taskRecord.assigneeId);
        stakeholderIds.add(taskRecord.createdById);
        for (const member of taskRecord.project.members) {
          stakeholderIds.add(member.userId);
        }
      }
    }

    const commentPreview =
      content.length > 140 ? `${content.slice(0, 137)}...` : content;

    if (resolvedParentId && parentAuthorId) {
      if (parentAuthorId !== user.id) {
        await notifyUsers({
          db: tx,
          recipientIds: [parentAuthorId],
          actorId: user.id,
          title: `New reply on ${taskNameForPreview}`,
          message: `${actorName} replied on "${taskNameForPreview}": ${commentPreview}`,
          type: NotificationType.COMMENT_REPLY,
          priority: NotificationPriority.LOW,
          projectId: access.projectId,
          taskId: access.taskId,
        });
      }
      stakeholderIds.delete(parentAuthorId);
    }

    await notifyUsers({
      db: tx,
      recipientIds: Array.from(stakeholderIds),
      actorId: user.id,
      title: `New comment on ${taskNameForPreview}`,
      message: `${actorName} commented on "${taskNameForPreview}": ${commentPreview}`,
      type: NotificationType.COMMENT_ADDED,
      priority: NotificationPriority.LOW,
      projectId: access.projectId,
      taskId: access.taskId,
    });
  });

  revalidateCollaborationPaths(access.projectId, access.taskId);
  return { success: true };
}

/**
 * Edits a comment. Strictly restricted to the original author.
 */
export async function editCommentAction(
  commentId: string,
  targetType: CollaborationTargetType,
  content: string
): Promise<{ success: boolean; error?: string }> {
  const user = await requireAuth();

  const parsed = editCommentSchema.safeParse({ commentId, targetType, content });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid comment update.",
    };
  }

  if (parsed.data.targetType === "project") {
    return {
      success: false,
      error: "Project comments are permanent and cannot be edited.",
    };
  }

  const existing = await prisma.taskComment.findUnique({
    where: { id: parsed.data.commentId },
    select: {
      id: true,
      authorId: true,
      taskId: true,
      task: { select: { projectId: true } },
    },
  });

  if (!existing) return { success: false, error: "Comment not found." };
  if (existing.authorId !== user.id) {
    return {
      success: false,
      error: "You can only edit your own comments.",
    };
  }

  const access = await assertCollaborationAccess(user, "task", existing.taskId);
  if (!access.authorized) {
    return { success: false, error: "Unauthorized." };
  }

  await prisma.taskComment.update({
    where: { id: existing.id },
    data: { content: parsed.data.content, editedAt: new Date() },
  });

  revalidateCollaborationPaths(existing.task.projectId, existing.taskId);
  return { success: true };
}

/**
 * Deletes a comment. Permitted for the comment's author or an ADMIN moderator.
 */
export async function deleteCommentAction(
  commentId: string,
  targetType: CollaborationTargetType
): Promise<{ success: boolean; error?: string }> {
  const user = await requireAuth();

  const parsed = deleteCommentSchema.safeParse({ commentId, targetType });
  if (!parsed.success) {
    return { success: false, error: "Invalid delete request." };
  }

  if (parsed.data.targetType === "project") {
    return {
      success: false,
      error: "Project comments are permanent and cannot be deleted.",
    };
  }

  const existing = await prisma.taskComment.findUnique({
    where: { id: parsed.data.commentId },
    select: {
      id: true,
      authorId: true,
      taskId: true,
      task: { select: { projectId: true } },
    },
  });

  if (!existing) return { success: false, error: "Comment not found." };

  const access = await assertCollaborationAccess(user, "task", existing.taskId);
  if (!access.authorized) {
    return { success: false, error: "Unauthorized." };
  }

  if (user.role !== Role.ADMIN && existing.authorId !== user.id) {
    return {
      success: false,
      error: "You can only delete your own comments.",
    };
  }

  await prisma.taskComment.delete({ where: { id: existing.id } });
  revalidateCollaborationPaths(existing.task.projectId, existing.taskId);
  return { success: true };
}
