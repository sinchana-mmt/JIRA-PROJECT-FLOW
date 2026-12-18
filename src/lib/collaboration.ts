import "server-only";
import { Role } from "@prisma/client";
import type { AuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export type CollaborationTargetType = "project" | "task" | "followup" | "issue";

export interface TargetAccessResult {
  authorized: boolean;
  projectId?: string;
  taskId?: string;
  dailyFollowupId?: string;
  issueId?: string;
  issueTicketKey?: string;
  label?: string;
}

export interface SerializedCommentNode {
  id: string;
  content: string;
  parentId: string | null;
  editedAt: Date | null;
  createdAt: Date;
  author: {
    id: string;
    name: string | null;
    email: string;
    image: string | null;
    role: Role;
  };
  replies: SerializedCommentNode[];
}

export interface AttachmentItem {
  id: string;
  filename: string;
  mimeType: string;
  fileSize: number;
  createdAt: Date;
  uploader: {
    id: string;
    name: string | null;
    email: string;
    image: string | null;
  };
}

/**
 * Verifies on the server whether a user is authorized to view/collaborate on
 * a project or task.
 */
export async function assertCollaborationAccess(
  user: Pick<AuthenticatedUser, "id" | "role"> & {
    departmentId?: string | null;
  },
  targetType: CollaborationTargetType,
  targetId: string
): Promise<TargetAccessResult> {
  if (!targetId.trim()) {
    return { authorized: false };
  }

  if (targetType === "project") {
    const project = await prisma.project.findFirst({
      where: {
        id: targetId,
        ...(user.role === Role.EMPLOYEE
          ? { members: { some: { userId: user.id } } }
          : {}),
      },
      select: { id: true, name: true },
    });

    if (!project) return { authorized: false };
    return {
      authorized: true,
      projectId: project.id,
      label: project.name,
    };
  }

  if (targetType === "followup") {
    const followup = await prisma.dailyFollowUp.findFirst({
      where: {
        id: targetId,
        ...(user.role === Role.EMPLOYEE ? { employeeId: user.id } : {}),
      },
      select: {
        id: true,
        projectId: true,
        entryDate: true,
      },
    });

    if (!followup) return { authorized: false };
    return {
      authorized: true,
      projectId: followup.projectId,
      dailyFollowupId: followup.id,
      label: `Daily Follow-up (${followup.entryDate.toISOString().slice(0, 10)})`,
    };
  }

  if (targetType === "issue") {
    let resolvedDeptId = user.departmentId ?? null;
    if (user.role === Role.EMPLOYEE && resolvedDeptId === null) {
      const dbUser = await prisma.user.findUnique({
        where: { id: user.id },
        select: { departmentId: true },
      });
      resolvedDeptId = dbUser?.departmentId ?? null;
    }

    const trimmedTarget = decodeURIComponent(targetId).trim();
    const issue = await prisma.issue.findFirst({
      where: {
        AND: [
          {
            OR: [
              { id: trimmedTarget },
              { ticketKey: trimmedTarget.toUpperCase() },
            ],
          },
          ...(user.role === Role.EMPLOYEE
            ? [
                {
                  OR: [
                    {
                      kind: "BUG" as const,
                      project: { members: { some: { userId: user.id } } },
                    },
                    {
                      kind: "TICKET" as const,
                      OR: [
                        { reportedById: user.id },
                        { assignedToId: user.id },
                        ...(resolvedDeptId
                          ? [{ departmentId: resolvedDeptId }]
                          : []),
                      ],
                    },
                  ],
                },
              ]
            : []),
        ],
      },
      select: { id: true, ticketKey: true, title: true, projectId: true, taskId: true },
    });

    if (!issue) return { authorized: false };
    return {
      authorized: true,
      projectId: issue.projectId ?? undefined,
      taskId: issue.taskId ?? undefined,
      issueId: issue.id,
      issueTicketKey: issue.ticketKey ?? undefined,
      label: issue.ticketKey ? `${issue.ticketKey} (${issue.title})` : issue.title,
    };
  }

  const task = await prisma.task.findFirst({
    where: {
      id: targetId,
      ...(user.role === Role.EMPLOYEE
        ? {
            OR: [
              { assigneeId: user.id },
              { project: { members: { some: { userId: user.id } } } },
            ],
          }
        : {}),
    },
    select: { id: true, issueKey: true, projectId: true },
  });

  if (!task) return { authorized: false };
  return {
    authorized: true,
    projectId: task.projectId,
    taskId: task.id,
    label: task.issueKey,
  };
}

/**
 * Fetches threaded comments (top-level comments + chronological replies) for a task or project.
 */
export async function getThreadedComments(
  targetType: "project" | "task",
  targetId: string
): Promise<SerializedCommentNode[]> {
  const selectFields = {
    id: true,
    content: true,
    parentId: true,
    editedAt: true,
    createdAt: true,
    author: {
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        role: true,
      },
    },
  } as const;

  const rows =
    targetType === "project"
      ? await prisma.projectComment.findMany({
          where: { projectId: targetId, parentId: null },
          orderBy: { createdAt: "asc" },
          select: {
            ...selectFields,
            replies: {
              orderBy: { createdAt: "asc" },
              select: selectFields,
            },
          },
        })
      : await prisma.taskComment.findMany({
          where: { taskId: targetId, parentId: null },
          orderBy: { createdAt: "desc" },
          select: {
            ...selectFields,
            replies: {
              orderBy: { createdAt: "asc" },
              select: selectFields,
            },
          },
        });

  return rows.map((row) => ({
    ...row,
    replies: row.replies.map((reply) => ({ ...reply, replies: [] })),
  }));
}

/**
 * Fetches attachment metadata for a task or project.
 */
export async function getAttachmentsForTarget(
  targetType: CollaborationTargetType,
  targetId: string
): Promise<AttachmentItem[]> {
  return prisma.attachment.findMany({
    where:
      targetType === "project"
        ? { projectId: targetId }
        : targetType === "followup"
          ? { dailyFollowupId: targetId }
          : targetType === "issue"
            ? { issueId: targetId }
            : { taskId: targetId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      filename: true,
      mimeType: true,
      fileSize: true,
      createdAt: true,
      uploader: {
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
        },
      },
    },
  });
}
