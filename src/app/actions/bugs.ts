"use server";

import { revalidatePath } from "next/cache";
import {
  IssueKind,
  IssuePriority,
  IssueStatus,
  IssueType,
  NotificationPriority,
  NotificationType,
  Role,
  type Prisma,
} from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { generateNextBugKey } from "@/lib/bugs";
import {
  getActiveAdminIds,
  notifyUsers,
  resolveIssueNotificationRecipients,
} from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import {
  addBugCommentSchema,
  bugPriorityEnum,
  bugStatusEnum,
  createBugSchema,
  reviewBugDecisionSchema,
  submitBugReviewSchema,
  updateBugSchema,
} from "@/lib/validations/bug";

export interface BugActionState {
  success?: boolean;
  error?: string;
  message?: string;
  bugId?: string;
  bugKey?: string;
  fieldErrors?: Record<string, string[]>;
}

function toNotificationPriority(priority: IssuePriority): NotificationPriority {
  if (priority === IssuePriority.CRITICAL) return NotificationPriority.CRITICAL;
  if (priority === IssuePriority.HIGH) return NotificationPriority.HIGH;
  if (priority === IssuePriority.MEDIUM) return NotificationPriority.MEDIUM;
  return NotificationPriority.LOW;
}

function collectFieldErrors(
  issues: Array<{ path: PropertyKey[]; message: string }>
): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] = [...(out[key] ?? []), issue.message];
  }
  return out;
}

function revalidateBugPaths(bugId?: string, projectId?: string | null) {
  revalidatePath("/admin", "layout");
  revalidatePath("/employee", "layout");
  revalidatePath("/admin/issues");
  revalidatePath("/employee/issues");
  revalidatePath("/admin/issues/[id]", "page");
  revalidatePath("/employee/issues/[id]", "page");
  revalidatePath("/admin/notifications");
  revalidatePath("/employee/notifications");
  if (bugId) {
    revalidatePath(`/admin/issues/${bugId}`);
    revalidatePath(`/employee/issues/${bugId}`);
  }
  if (projectId) {
    revalidatePath(`/admin/projects/${projectId}`);
    revalidatePath(`/employee/projects/${projectId}`);
  }
}

async function canAccessProjectForBug(
  userId: string,
  role: Role,
  projectId: string | null
): Promise<boolean> {
  if (!projectId) return false;
  if (role === Role.ADMIN) return true;
  const membership = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId } },
    select: { id: true },
  });
  return Boolean(membership);
}

async function getProjectMemberUser(projectId: string, userId: string | null) {
  if (!userId) return { valid: true, label: null as string | null };
  const member = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId } },
    include: {
      user: { select: { id: true, name: true, email: true, isActive: true } },
    },
  });
  if (!member || !member.user.isActive) {
    return { valid: false, label: null };
  }
  return {
    valid: true,
    label: member.user.name ?? member.user.email,
  };
}

async function getReviewerCandidate(projectId: string, reviewerId: string | null) {
  if (!reviewerId) return { valid: true, label: null as string | null };
  const member = await getProjectMemberUser(projectId, reviewerId);
  if (member.valid) return member;
  const admin = await prisma.user.findFirst({
    where: { id: reviewerId, role: Role.ADMIN, isActive: true, deletedAt: null },
    select: { id: true, name: true, email: true },
  });
  if (admin) {
    return { valid: true, label: admin.name ?? admin.email };
  }
  return { valid: false, label: null };
}

async function getBugProjectRecipientIds(
  tx: Prisma.TransactionClient,
  projectId: string,
  extraIds: Array<string | null | undefined> = []
): Promise<string[]> {
  const [members, adminIds] = await Promise.all([
    tx.projectMember.findMany({
      where: {
        projectId,
        user: { isActive: true, deletedAt: null },
      },
      select: { userId: true },
    }),
    getActiveAdminIds(tx),
  ]);

  return Array.from(
    new Set([
      ...members.map((m) => m.userId),
      ...adminIds,
      ...extraIds.filter((id): id is string => Boolean(id)),
    ])
  );
}

/**
 * Creates a collaborative Project Bug inside Issues & Follow-ups (`kind = BUG`).
 * Enforces ProjectMember access for Employees and validates project members for assignee.
 */
export async function createBugAction(
  _prevState: BugActionState,
  formData: FormData
): Promise<BugActionState> {
  const user = await requireAuth();

  const parsed = createBugSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description"),
    customerId: String(formData.get("customerId") ?? ""),
    branchId: String(formData.get("branchId") ?? ""),
    projectId: formData.get("projectId"),
    taskId: formData.get("taskId") ?? "",
    assignedToId: formData.get("assignedToId") ?? "",
    priority: formData.get("priority") ?? "MEDIUM",
    status: formData.get("status") ?? "OPEN",
    progress: formData.get("progress") ?? 0,
    reproductionSteps: formData.get("reproductionSteps") ?? "",
    expectedResult: formData.get("expectedResult") ?? "",
    actualResult: formData.get("actualResult") ?? "",
  });

  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields before submitting the bug.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const data = parsed.data;
  const project = await prisma.project.findUnique({
    where: { id: data.projectId },
    select: {
      id: true,
      name: true,
      customerId: true,
      branchId: true,
      customer: { select: { id: true, name: true } },
      branch: { select: { id: true, name: true, branchCode: true } },
    },
  });
  if (!project) {
    return {
      error: "Selected project does not exist.",
      fieldErrors: { projectId: ["Project not found."] },
    };
  }

  const resolvedCustomerId = data.customerId ?? project.customerId;
  if (data.customerId && project.customerId && data.customerId !== project.customerId) {
    return {
      error: "Selected project does not belong to the chosen customer.",
      fieldErrors: { projectId: ["Project must belong to the chosen customer."] },
    };
  }

  let resolvedBranchId: string | null = data.branchId ?? project.branchId ?? null;
  let resolvedBranchLabel = project.branch
    ? `${project.branch.branchCode} · ${project.branch.name}`
    : "Company-wide";

  if (data.branchId && resolvedCustomerId) {
    const branch = await prisma.customerBranch.findFirst({
      where: { id: data.branchId, customerId: resolvedCustomerId },
      select: { id: true, branchCode: true, name: true },
    });
    if (!branch) {
      return {
        error: "Selected branch does not belong to the chosen customer.",
        fieldErrors: { branchId: ["Select a branch belonging to the customer."] },
      };
    }
    resolvedBranchId = branch.id;
    resolvedBranchLabel = `${branch.branchCode} · ${branch.name}`;
  }

  const customerLabel =
    project.customer?.name ??
    (resolvedCustomerId
      ? (
          await prisma.customer.findUnique({
            where: { id: resolvedCustomerId },
            select: { name: true },
          })
        )?.name ?? "Organization"
      : "Organization");

  const allowed = await canAccessProjectForBug(
    user.id,
    user.role,
    project.id
  );
  if (!allowed) {
    return {
      error: "You must be a member of the selected project to report bugs for it.",
    };
  }

  if (data.taskId) {
    const linkedTask = await prisma.task.findFirst({
      where: { id: data.taskId, projectId: project.id },
      select: { id: true },
    });
    if (!linkedTask) {
      return {
        error: "Selected Story / Task does not belong to the chosen project.",
        fieldErrors: {
          taskId: ["Choose a task belonging to the selected project."],
        },
      };
    }
  }

  const assigneeCheck = await getProjectMemberUser(
    project.id,
    data.assignedToId
  );
  if (!assigneeCheck.valid) {
    return {
      error: "Assigned member must belong to the selected project.",
      fieldErrors: {
        assignedToId: ["Select a member of the chosen project."],
      },
    };
  }

  try {
    const created = await prisma.$transaction(async (tx) => {
      const bugKey = await generateNextBugKey(tx);
      const bug = await tx.issue.create({
        data: {
          kind: IssueKind.BUG,
          ticketKey: bugKey,
          title: data.title,
          description: data.description,
          issueType: IssueType.TECHNICAL_ISSUE,
          priority: data.priority,
          status: data.status,
          progress: data.progress,
          reproductionSteps: data.reproductionSteps,
          expectedResult: data.expectedResult,
          actualResult: data.actualResult,
          customerId: resolvedCustomerId,
          branchId: resolvedBranchId,
          projectId: project.id,
          taskId: data.taskId,
          reportedById: user.id,
          assignedToId: data.assignedToId,
        },
        select: { id: true, ticketKey: true, title: true },
      });

      await tx.issueHistory.create({
        data: {
          issueId: bug.id,
          actorId: user.id,
          field: "created",
          action: `reported bug ${bugKey} on ${project.name}`,
          newValue: data.status,
        },
      });

      await tx.activity.create({
        data: {
          category: "Bug reported",
          action: `reported ${bugKey} ("${bug.title}") in ${project.name} (${customerLabel})`,
          newValue: data.status,
          description: `Priority: ${data.priority} • Progress: ${data.progress}%${
            assigneeCheck.label ? ` • Assigned: ${assigneeCheck.label}` : ""
          }`,
          actorId: user.id,
          customerId: resolvedCustomerId,
          branchId: resolvedBranchId,
          projectId: project.id,
          taskId: data.taskId,
          issueId: bug.id,
        },
      });

      const raisedByLabel = user.name ?? user.email;

      if (data.assignedToId) {
        await tx.activity.create({
          data: {
            category: "Bug assigned",
            action: `assigned ${bugKey} to ${assigneeCheck.label}`,
            oldValue: "Unassigned",
            newValue: assigneeCheck.label,
            actorId: user.id,
            customerId: resolvedCustomerId,
            branchId: resolvedBranchId,
            projectId: project.id,
            taskId: data.taskId,
            issueId: bug.id,
          },
        });

        await notifyUsers({
          db: tx,
          recipientIds: [data.assignedToId],
          actorId: user.id,
          title: `Bug assigned: ${bugKey} (${customerLabel})`,
          message: `Customer: ${customerLabel} | Branch: ${resolvedBranchLabel} | Priority: ${data.priority} | Raised by: ${raisedByLabel} — Assigned "${bug.title}" in ${project.name}.`,
          type: NotificationType.BUG_ASSIGNED,
          priority: toNotificationPriority(data.priority),
          projectId: project.id,
          issueId: bug.id,
          dedupePrefix: `bug-assign:${bug.id}:${data.assignedToId}`,
        });
      }

      const memberIds = await resolveIssueNotificationRecipients({
        kind: "BUG",
        projectId: project.id,
        assignedToId: data.assignedToId,
        db: tx,
      });
      const otherMembers = memberIds.filter((id) => id !== data.assignedToId);
      await notifyUsers({
        db: tx,
        recipientIds: otherMembers,
        actorId: user.id,
        title: `New bug reported: ${bugKey} (${customerLabel})`,
        message: `Customer: ${customerLabel} | Branch: ${resolvedBranchLabel} | Priority: ${data.priority} | Raised by: ${raisedByLabel} — "${bug.title}" in ${project.name}.`,
        type: NotificationType.BUG_REPORTED,
        priority: toNotificationPriority(data.priority),
        projectId: project.id,
        issueId: bug.id,
        dedupePrefix: `bug-reported:${bug.id}`,
      });

      return bug;
    });

    revalidateBugPaths(created.id, project.id);
    return {
      success: true,
      bugId: created.id,
      bugKey: created.ticketKey ?? undefined,
      message: `Bug ${created.ticketKey} created successfully.`,
    };
  } catch (error) {
    console.error("Create bug error:", error);
    return { error: "Unable to create bug right now. Please try again." };
  }
}

/**
 * Collaborative bug edit action available to ALL authorized ProjectMembers & Admins.
 * Non-members are rejected server-side.
 */
export async function updateBugAction(
  _prevState: BugActionState,
  formData: FormData
): Promise<BugActionState> {
  const user = await requireAuth();

  const parsed = updateBugSchema.safeParse({
    bugId: formData.get("bugId"),
    title: formData.get("title"),
    description: formData.get("description"),
    taskId: formData.get("taskId") ?? "",
    assignedToId: formData.get("assignedToId") ?? "",
    priority: formData.get("priority") ?? "MEDIUM",
    progress: formData.get("progress") ?? 0,
    reproductionSteps: formData.get("reproductionSteps") ?? "",
    expectedResult: formData.get("expectedResult") ?? "",
    actualResult: formData.get("actualResult") ?? "",
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Please review the bug fields.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const data = parsed.data;
  const existing = await prisma.issue.findFirst({
    where: { id: data.bugId, kind: IssueKind.BUG },
    include: {
      assignedTo: { select: { name: true, email: true } },
    },
  });

  if (!existing || !existing.projectId) {
    return { error: "Bug not found." };
  }

  const allowed = await canAccessProjectForBug(
    user.id,
    user.role,
    existing.projectId
  );
  if (!allowed) {
    return { error: "Only members of this project or an Admin can edit this bug." };
  }

  if (data.taskId) {
    const linkedTask = await prisma.task.findFirst({
      where: { id: data.taskId, projectId: existing.projectId },
      select: { id: true },
    });
    if (!linkedTask) {
      return {
        error: "Selected Story / Task does not belong to this project.",
      };
    }
  }

  const assigneeCheck = await getProjectMemberUser(
    existing.projectId,
    data.assignedToId
  );
  if (!assigneeCheck.valid) {
    return { error: "Assignee must belong to this project." };
  }

  const bugKey = existing.ticketKey ?? existing.id.slice(0, 8).toUpperCase();

  await prisma.$transaction(async (tx) => {
    await tx.issue.update({
      where: { id: existing.id },
      data: {
        title: data.title,
        description: data.description,
        taskId: data.taskId,
        assignedToId: data.assignedToId,
        priority: data.priority,
        progress: data.progress,
        reproductionSteps: data.reproductionSteps,
        expectedResult: data.expectedResult,
        actualResult: data.actualResult,
      },
    });

    const diffs: Array<{
      category: string;
      field: string;
      action: string;
      oldValue: string | null;
      newValue: string | null;
      description?: string;
    }> = [];

    if (
      existing.title !== data.title ||
      existing.description !== data.description ||
      existing.reproductionSteps !== data.reproductionSteps ||
      existing.expectedResult !== data.expectedResult ||
      existing.actualResult !== data.actualResult ||
      existing.taskId !== data.taskId
    ) {
      diffs.push({
        category: "Bug edited",
        field: "details",
        action: `edited ${bugKey} details`,
        oldValue: existing.title !== data.title ? existing.title : null,
        newValue: existing.title !== data.title ? data.title : null,
        description: "Updated bug summary, reproduction steps, or results.",
      });
    }

    if (existing.progress !== data.progress) {
      diffs.push({
        category: "Progress changed",
        field: "progress",
        action: `updated progress on ${bugKey}`,
        oldValue: `${existing.progress}%`,
        newValue: `${data.progress}%`,
      });
    }

    if (existing.priority !== data.priority) {
      diffs.push({
        category: "Priority changed",
        field: "priority",
        action: `changed priority of ${bugKey}`,
        oldValue: existing.priority,
        newValue: data.priority,
      });
    }

    if (existing.assignedToId !== data.assignedToId) {
      const oldName = existing.assignedTo
        ? existing.assignedTo.name ?? existing.assignedTo.email
        : "Unassigned";
      diffs.push({
        category: "Bug assigned",
        field: "assignee",
        action: `assigned ${bugKey}`,
        oldValue: oldName,
        newValue: assigneeCheck.label ?? "Unassigned",
      });
    }

    if (diffs.length > 0) {
      await tx.issueHistory.createMany({
        data: diffs.map((d) => ({
          issueId: existing.id,
          actorId: user.id,
          field: d.field,
          action: d.action,
          oldValue: d.oldValue,
          newValue: d.newValue,
        })),
      });

      await tx.activity.createMany({
        data: diffs.map((d) => ({
          category: d.category,
          action: d.action,
          oldValue: d.oldValue,
          newValue: d.newValue,
          description: d.description ?? null,
          actorId: user.id,
          projectId: existing.projectId,
          taskId: data.taskId,
          issueId: existing.id,
        })),
      });
    }

    if (existing.assignedToId !== data.assignedToId && data.assignedToId) {
      await notifyUsers({
        db: tx,
        recipientIds: [data.assignedToId],
        actorId: user.id,
        title: `Bug assigned: ${bugKey}`,
        message: `${user.name ?? user.email} assigned "${data.title}" to you.`,
        type: NotificationType.BUG_ASSIGNED,
        priority: toNotificationPriority(data.priority),
        projectId: existing.projectId,
        issueId: existing.id,
        dedupePrefix: `bug-assign:${existing.id}:${data.assignedToId}:${existing.updatedAt.getTime()}`,
      });
    } else if (diffs.length > 0) {
      const recipients = await getBugProjectRecipientIds(tx, existing.projectId!, [
        existing.reportedById,
        data.assignedToId,
        existing.reviewerId,
      ]);
      await notifyUsers({
        db: tx,
        recipientIds: recipients,
        actorId: user.id,
        title: `Bug updated: ${bugKey}`,
        message: `${user.name ?? user.email} updated "${data.title}" (${diffs
          .map((d) => d.category)
          .join(", ")}).`,
        type: NotificationType.BUG_UPDATED,
        priority: toNotificationPriority(data.priority),
        projectId: existing.projectId,
        issueId: existing.id,
      });
    }
  });

  revalidateBugPaths(existing.id, existing.projectId);
  return { success: true, message: "Bug details saved." };
}

export async function updateBugProgressAction(
  bugId: string,
  progress: number
): Promise<{ success: boolean; error?: string; progress?: number }> {
  const user = await requireAuth();
  const clamped = Math.round(Number(progress));
  if (!Number.isFinite(clamped) || clamped < 0 || clamped > 100) {
    return { success: false, error: "Progress must be between 0% and 100%." };
  }

  const existing = await prisma.issue.findFirst({
    where: { id: bugId, kind: IssueKind.BUG },
    select: {
      id: true,
      ticketKey: true,
      title: true,
      progress: true,
      priority: true,
      projectId: true,
      reportedById: true,
      assignedToId: true,
      reviewerId: true,
    },
  });

  if (!existing || !existing.projectId) {
    return { success: false, error: "Bug not found." };
  }

  const allowed = await canAccessProjectForBug(
    user.id,
    user.role,
    existing.projectId
  );
  if (!allowed) {
    return { success: false, error: "Only project members can update progress." };
  }

  if (existing.progress === clamped) {
    return { success: true, progress: clamped };
  }

  const bugKey = existing.ticketKey ?? existing.id.slice(0, 8).toUpperCase();

  await prisma.$transaction(async (tx) => {
    await tx.issue.update({
      where: { id: existing.id },
      data: { progress: clamped },
    });

    await tx.issueHistory.create({
      data: {
        issueId: existing.id,
        actorId: user.id,
        field: "progress",
        action: `updated progress on ${bugKey}`,
        oldValue: `${existing.progress}%`,
        newValue: `${clamped}%`,
      },
    });

    await tx.activity.create({
      data: {
        category: "Progress changed",
        action: `updated progress on ${bugKey}`,
        oldValue: `${existing.progress}%`,
        newValue: `${clamped}%`,
        actorId: user.id,
        projectId: existing.projectId,
        issueId: existing.id,
      },
    });
  });

  revalidateBugPaths(existing.id, existing.projectId);
  return { success: true, progress: clamped };
}

export async function assignBugMemberAction(
  bugId: string,
  assignedToId: string | null
): Promise<{ success: boolean; error?: string }> {
  const user = await requireAuth();

  const existing = await prisma.issue.findFirst({
    where: { id: bugId, kind: IssueKind.BUG },
    include: { assignedTo: { select: { name: true, email: true } } },
  });

  if (!existing || !existing.projectId) {
    return { success: false, error: "Bug not found." };
  }

  const allowed = await canAccessProjectForBug(
    user.id,
    user.role,
    existing.projectId
  );
  if (!allowed) {
    return { success: false, error: "Only project members can assign bugs." };
  }

  const nextAssigneeId = assignedToId?.trim() || null;
  const memberCheck = await getProjectMemberUser(
    existing.projectId,
    nextAssigneeId
  );
  if (!memberCheck.valid) {
    return {
      success: false,
      error: "Assigned member must belong to this project.",
    };
  }

  if (existing.assignedToId === nextAssigneeId) {
    return { success: true };
  }

  const bugKey = existing.ticketKey ?? existing.id.slice(0, 8).toUpperCase();
  const oldName = existing.assignedTo
    ? existing.assignedTo.name ?? existing.assignedTo.email
    : "Unassigned";
  const newName = memberCheck.label ?? "Unassigned";

  await prisma.$transaction(async (tx) => {
    await tx.issue.update({
      where: { id: existing.id },
      data: { assignedToId: nextAssigneeId },
    });

    await tx.issueHistory.create({
      data: {
        issueId: existing.id,
        actorId: user.id,
        field: "assignee",
        action: `assigned ${bugKey}`,
        oldValue: oldName,
        newValue: newName,
      },
    });

    await tx.activity.create({
      data: {
        category: "Bug assigned",
        action: `assigned ${bugKey} to ${newName}`,
        oldValue: oldName,
        newValue: newName,
        actorId: user.id,
        projectId: existing.projectId,
        issueId: existing.id,
      },
    });

    if (nextAssigneeId) {
      await notifyUsers({
        db: tx,
        recipientIds: [nextAssigneeId],
        actorId: user.id,
        title: `Bug assigned: ${bugKey}`,
        message: `${user.name ?? user.email} assigned "${existing.title}" to you.`,
        type: NotificationType.BUG_ASSIGNED,
        priority: toNotificationPriority(existing.priority),
        projectId: existing.projectId,
        issueId: existing.id,
      });
    }
  });

  revalidateBugPaths(existing.id, existing.projectId);
  return { success: true };
}

export async function changeBugPriorityAction(
  bugId: string,
  nextPriority: IssuePriority
): Promise<{ success: boolean; error?: string }> {
  const user = await requireAuth();
  const parsed = bugPriorityEnum.safeParse(nextPriority);
  if (!parsed.success) {
    return { success: false, error: "Invalid priority value." };
  }

  const existing = await prisma.issue.findFirst({
    where: { id: bugId, kind: IssueKind.BUG },
    select: {
      id: true,
      ticketKey: true,
      title: true,
      priority: true,
      projectId: true,
      reportedById: true,
      assignedToId: true,
      reviewerId: true,
    },
  });

  if (!existing || !existing.projectId) {
    return { success: false, error: "Bug not found." };
  }

  const allowed = await canAccessProjectForBug(
    user.id,
    user.role,
    existing.projectId
  );
  if (!allowed) {
    return { success: false, error: "Only project members can update priority." };
  }

  if (existing.priority === parsed.data) {
    return { success: true };
  }

  const bugKey = existing.ticketKey ?? existing.id.slice(0, 8).toUpperCase();

  await prisma.$transaction(async (tx) => {
    await tx.issue.update({
      where: { id: existing.id },
      data: { priority: parsed.data },
    });

    await tx.issueHistory.create({
      data: {
        issueId: existing.id,
        actorId: user.id,
        field: "priority",
        action: `changed priority on ${bugKey}`,
        oldValue: existing.priority,
        newValue: parsed.data,
      },
    });

    await tx.activity.create({
      data: {
        category: "Priority changed",
        action: `changed priority of ${bugKey}`,
        oldValue: existing.priority,
        newValue: parsed.data,
        actorId: user.id,
        projectId: existing.projectId,
        issueId: existing.id,
      },
    });

    const recipients = await getBugProjectRecipientIds(tx, existing.projectId!, [
      existing.reportedById,
      existing.assignedToId,
      existing.reviewerId,
    ]);
    await notifyUsers({
      db: tx,
      recipientIds: recipients,
      actorId: user.id,
      title: `Bug priority updated: ${bugKey}`,
      message: `${user.name ?? user.email} changed priority of "${existing.title}" from ${existing.priority} to ${parsed.data}.`,
      type: NotificationType.BUG_UPDATED,
      priority: toNotificationPriority(parsed.data),
      projectId: existing.projectId,
      issueId: existing.id,
    });
  });

  revalidateBugPaths(existing.id, existing.projectId);
  return { success: true };
}

export async function assignBugReviewerAction(
  bugId: string,
  reviewerId: string | null
): Promise<{ success: boolean; error?: string }> {
  const user = await requireAuth();

  const existing = await prisma.issue.findFirst({
    where: { id: bugId, kind: IssueKind.BUG },
    include: { reviewer: { select: { name: true, email: true } } },
  });

  if (!existing || !existing.projectId) {
    return { success: false, error: "Bug not found." };
  }

  const allowed = await canAccessProjectForBug(
    user.id,
    user.role,
    existing.projectId
  );
  if (!allowed) {
    return { success: false, error: "Only project members can assign a reviewer." };
  }

  const nextReviewerId = reviewerId?.trim() || null;
  const candidate = await getReviewerCandidate(
    existing.projectId,
    nextReviewerId
  );
  if (!candidate.valid) {
    return {
      success: false,
      error: "Reviewer must be a project member or active Admin.",
    };
  }

  if (existing.reviewerId === nextReviewerId) {
    return { success: true };
  }

  const bugKey = existing.ticketKey ?? existing.id.slice(0, 8).toUpperCase();
  const oldReviewer = existing.reviewer
    ? existing.reviewer.name ?? existing.reviewer.email
    : "Unassigned";
  const newReviewer = candidate.label ?? "Unassigned";

  await prisma.$transaction(async (tx) => {
    await tx.issue.update({
      where: { id: existing.id },
      data: { reviewerId: nextReviewerId },
    });

    await tx.issueHistory.create({
      data: {
        issueId: existing.id,
        actorId: user.id,
        field: "reviewer",
        action: `assigned reviewer for ${bugKey}`,
        oldValue: oldReviewer,
        newValue: newReviewer,
      },
    });

    await tx.activity.create({
      data: {
        category: "Reviewer assigned",
        action: `assigned ${newReviewer} as reviewer for ${bugKey}`,
        oldValue: oldReviewer,
        newValue: newReviewer,
        actorId: user.id,
        projectId: existing.projectId,
        issueId: existing.id,
      },
    });

    if (nextReviewerId) {
      await notifyUsers({
        db: tx,
        recipientIds: [nextReviewerId],
        actorId: user.id,
        title: `Review assigned: ${bugKey}`,
        message: `${user.name ?? user.email} selected you as reviewer for "${existing.title}".`,
        type: NotificationType.BUG_REVIEWER_ASSIGNED,
        priority: toNotificationPriority(existing.priority),
        projectId: existing.projectId,
        issueId: existing.id,
      });
    }
  });

  revalidateBugPaths(existing.id, existing.projectId);
  return { success: true };
}

/**
 * Submits a bug fix for peer review -> transitions to READY_FOR_REVIEW.
 */
export async function submitBugForReviewAction(
  _prevState: BugActionState,
  formData: FormData
): Promise<BugActionState> {
  const user = await requireAuth();

  const parsed = submitBugReviewSchema.safeParse({
    bugId: formData.get("bugId"),
    reviewerId: formData.get("reviewerId") ?? "",
    submissionNote: formData.get("submissionNote") ?? "",
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid review submission.",
    };
  }

  const { bugId, reviewerId, submissionNote } = parsed.data;
  const existing = await prisma.issue.findFirst({
    where: { id: bugId, kind: IssueKind.BUG },
    select: {
      id: true,
      ticketKey: true,
      title: true,
      status: true,
      priority: true,
      projectId: true,
      reviewerId: true,
      reportedById: true,
      assignedToId: true,
    },
  });

  if (!existing || !existing.projectId) {
    return { error: "Bug not found." };
  }

  const allowed = await canAccessProjectForBug(
    user.id,
    user.role,
    existing.projectId
  );
  if (!allowed) {
    return { error: "Only project members can submit fixes for review." };
  }

  if (
    existing.status === IssueStatus.VERIFIED ||
    existing.status === IssueStatus.CLOSED
  ) {
    return { error: "Verified or closed bugs cannot be submitted for review." };
  }

  const nextReviewerId = reviewerId ?? existing.reviewerId ?? null;
  if (nextReviewerId) {
    const check = await getReviewerCandidate(existing.projectId, nextReviewerId);
    if (!check.valid) {
      return {
        error: "Selected reviewer must be a member of this project or an Admin.",
      };
    }
  }

  const bugKey = existing.ticketKey ?? existing.id.slice(0, 8).toUpperCase();
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    await tx.issue.update({
      where: { id: existing.id },
      data: {
        status: IssueStatus.READY_FOR_REVIEW,
        submittedById: user.id,
        submittedForReviewAt: now,
        reviewerId: nextReviewerId,
        reviewDecision: null,
        ...(submissionNote ? { reviewComment: submissionNote } : {}),
      },
    });

    await tx.issueHistory.create({
      data: {
        issueId: existing.id,
        actorId: user.id,
        field: "status",
        action: `submitted ${bugKey} fix for review`,
        oldValue: existing.status,
        newValue: IssueStatus.READY_FOR_REVIEW,
      },
    });

    await tx.activity.create({
      data: {
        category: "Review submitted",
        action: `submitted ${bugKey} fix for review`,
        oldValue: existing.status,
        newValue: IssueStatus.READY_FOR_REVIEW,
        description: submissionNote ?? undefined,
        actorId: user.id,
        projectId: existing.projectId,
        issueId: existing.id,
      },
    });

    const recipients = await getBugProjectRecipientIds(tx, existing.projectId!, [
      existing.reportedById,
      existing.assignedToId,
      nextReviewerId,
    ]);
    await notifyUsers({
      db: tx,
      recipientIds: recipients,
      actorId: user.id,
      title: `Bug ready for review: ${bugKey}`,
      message: `${user.name ?? user.email} submitted fix for "${existing.title}" for peer review.`,
      type: NotificationType.BUG_SUBMITTED_FOR_REVIEW,
      priority: toNotificationPriority(existing.priority),
      projectId: existing.projectId,
      issueId: existing.id,
    });
  });

  revalidateBugPaths(existing.id, existing.projectId);
  return { success: true, message: "Bug fix submitted for review." };
}

/**
 * Reviewer approves (-> VERIFIED) or requests changes (-> returns to IN_PROGRESS).
 * Enforces self-approval restriction unless explicit Admin override is confirmed.
 */
export async function reviewBugDecisionAction(
  _prevState: BugActionState,
  formData: FormData
): Promise<BugActionState> {
  const user = await requireAuth();

  const parsed = reviewBugDecisionSchema.safeParse({
    bugId: formData.get("bugId"),
    decision: formData.get("decision"),
    reviewComment: formData.get("reviewComment") ?? "",
    adminOverrideSelfApprove:
      formData.get("adminOverrideSelfApprove") === "on" ||
      formData.get("adminOverrideSelfApprove") === "true",
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid review request.",
    };
  }

  const { bugId, decision, reviewComment, adminOverrideSelfApprove } =
    parsed.data;

  const existing = await prisma.issue.findFirst({
    where: { id: bugId, kind: IssueKind.BUG },
    select: {
      id: true,
      ticketKey: true,
      title: true,
      status: true,
      priority: true,
      projectId: true,
      submittedById: true,
      reportedById: true,
      assignedToId: true,
      reviewerId: true,
    },
  });

  if (!existing || !existing.projectId) {
    return { error: "Bug not found." };
  }

  const allowed = await canAccessProjectForBug(
    user.id,
    user.role,
    existing.projectId
  );
  if (!allowed) {
    return { error: "Only members of this project or an Admin can review bugs." };
  }

  if (existing.status !== IssueStatus.READY_FOR_REVIEW) {
    return { error: "Only bugs in READY_FOR_REVIEW status can be reviewed." };
  }

  if (decision === "request_changes" && (!reviewComment || reviewComment.length < 3)) {
    return {
      error: "Please include review feedback explaining what changes are needed.",
    };
  }

  const isSelfSubmission = existing.submittedById === user.id;
  if (decision === "approve" && isSelfSubmission) {
    if (user.role !== Role.ADMIN) {
      return {
        error:
          "You cannot approve your own bug fix submission. Ask another project member or an Admin to review it.",
      };
    }
    if (!adminOverrideSelfApprove) {
      return {
        error:
          "Self-approval requires explicitly checking the Admin Override confirmation.",
      };
    }
  }

  const nextStatus =
    decision === "approve" ? IssueStatus.VERIFIED : IssueStatus.IN_PROGRESS;
  const bugKey = existing.ticketKey ?? existing.id.slice(0, 8).toUpperCase();
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    await tx.issue.update({
      where: { id: existing.id },
      data: {
        status: nextStatus,
        reviewedById: user.id,
        reviewedAt: now,
        reviewDecision: decision === "approve" ? "APPROVED" : "CHANGES_REQUESTED",
        reviewComment,
        ...(decision === "approve"
          ? { resolvedAt: now, progress: 100 }
          : {}),
      },
    });

    await tx.issueHistory.create({
      data: {
        issueId: existing.id,
        actorId: user.id,
        field: "review",
        action:
          decision === "approve"
            ? `verified fix for ${bugKey}`
            : `requested changes on ${bugKey}`,
        oldValue: IssueStatus.READY_FOR_REVIEW,
        newValue:
          decision === "approve"
            ? IssueStatus.VERIFIED
            : "IN_PROGRESS (Changes Requested)",
      },
    });

    await tx.activity.create({
      data: {
        category:
          decision === "approve" ? "Review approved" : "Changes requested",
        action:
          decision === "approve"
            ? isSelfSubmission
              ? `approved and verified ${bugKey} (Admin self-approval override)`
              : `approved and verified ${bugKey}`
            : `requested changes on ${bugKey} and returned to In Progress`,
        oldValue: IssueStatus.READY_FOR_REVIEW,
        newValue:
          decision === "approve"
            ? IssueStatus.VERIFIED
            : `${IssueStatus.IN_PROGRESS} (Changes Requested)`,
        description: reviewComment ?? undefined,
        actorId: user.id,
        projectId: existing.projectId,
        issueId: existing.id,
      },
    });

    const recipients = await getBugProjectRecipientIds(tx, existing.projectId!, [
      existing.submittedById,
      existing.reportedById,
      existing.assignedToId,
      existing.reviewerId,
    ]);
    await notifyUsers({
      db: tx,
      recipientIds: recipients,
      actorId: user.id,
      title:
        decision === "approve"
          ? `Bug verified: ${bugKey}`
          : `Changes requested on ${bugKey}`,
      message:
        decision === "approve"
          ? `${user.name ?? user.email} verified "${existing.title}".${
              reviewComment ? ` Review: ${reviewComment}` : ""
            }`
          : `${user.name ?? user.email} requested changes on "${existing.title}" and returned it to In Progress. Note: ${reviewComment}`,
      type:
        decision === "approve"
          ? NotificationType.BUG_VERIFIED
          : NotificationType.BUG_CHANGES_REQUESTED,
      priority: toNotificationPriority(existing.priority),
      projectId: existing.projectId,
      issueId: existing.id,
    });
  });

  revalidateBugPaths(existing.id, existing.projectId);
  return {
    success: true,
    message:
      decision === "approve"
        ? "Bug fix approved and marked VERIFIED."
        : "Changes requested; bug returned to IN_PROGRESS.",
  };
}

/**
 * Transitions bug status across OPEN / IN_PROGRESS / READY_FOR_REVIEW / VERIFIED / CLOSED.
 */
export async function changeBugStatusAction(
  bugId: string,
  nextStatus: IssueStatus
): Promise<{ success: boolean; error?: string }> {
  const user = await requireAuth();
  const parsed = bugStatusEnum.safeParse(nextStatus);
  if (!parsed.success) {
    return { success: false, error: "Invalid bug status." };
  }

  const existing = await prisma.issue.findFirst({
    where: { id: bugId, kind: IssueKind.BUG },
    select: {
      id: true,
      ticketKey: true,
      title: true,
      status: true,
      priority: true,
      projectId: true,
      submittedById: true,
      reportedById: true,
      assignedToId: true,
      reviewerId: true,
    },
  });

  if (!existing || !existing.projectId) {
    return { success: false, error: "Bug not found." };
  }

  const allowed = await canAccessProjectForBug(
    user.id,
    user.role,
    existing.projectId
  );
  if (!allowed) {
    return { success: false, error: "Only project members can update bug status." };
  }

  if (existing.status === parsed.data) {
    return { success: true };
  }

  if (parsed.data === IssueStatus.VERIFIED && existing.submittedById === user.id && user.role !== Role.ADMIN) {
    return {
      success: false,
      error: "You cannot verify your own bug fix submission.",
    };
  }

  const bugKey = existing.ticketKey ?? existing.id.slice(0, 8).toUpperCase();
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    await tx.issue.update({
      where: { id: existing.id },
      data: {
        status: parsed.data,
        ...(parsed.data === IssueStatus.READY_FOR_REVIEW
          ? { submittedById: user.id, submittedForReviewAt: now }
          : {}),
        ...(parsed.data === IssueStatus.VERIFIED
          ? {
              reviewedById: user.id,
              reviewedAt: now,
              reviewDecision: "APPROVED",
              resolvedAt: now,
            }
          : {}),
        ...(parsed.data === IssueStatus.CLOSED
          ? { closedAt: now }
          : { closedAt: null }),
      },
    });

    await tx.issueHistory.create({
      data: {
        issueId: existing.id,
        actorId: user.id,
        field: "status",
        action: `changed status on ${bugKey}`,
        oldValue: existing.status,
        newValue: parsed.data,
      },
    });

    await tx.activity.create({
      data: {
        category:
          parsed.data === IssueStatus.CLOSED
            ? "Bug closed"
            : parsed.data === IssueStatus.READY_FOR_REVIEW
              ? "Review submitted"
              : "Status changed",
        action:
          parsed.data === IssueStatus.CLOSED
            ? `closed bug ${bugKey}`
            : `changed status of ${bugKey}`,
        oldValue: existing.status,
        newValue: parsed.data,
        actorId: user.id,
        projectId: existing.projectId,
        issueId: existing.id,
      },
    });

    if (
      parsed.data === IssueStatus.CLOSED ||
      parsed.data === IssueStatus.VERIFIED ||
      parsed.data === IssueStatus.READY_FOR_REVIEW
    ) {
      const recipients = await getBugProjectRecipientIds(tx, existing.projectId!, [
        existing.reportedById,
        existing.assignedToId,
        existing.reviewerId,
      ]);
      const type =
        parsed.data === IssueStatus.CLOSED
          ? NotificationType.BUG_CLOSED
          : parsed.data === IssueStatus.VERIFIED
            ? NotificationType.BUG_VERIFIED
            : NotificationType.BUG_SUBMITTED_FOR_REVIEW;
      await notifyUsers({
        db: tx,
        recipientIds: recipients,
        actorId: user.id,
        title:
          parsed.data === IssueStatus.CLOSED
            ? `Bug closed: ${bugKey}`
            : parsed.data === IssueStatus.VERIFIED
              ? `Bug verified: ${bugKey}`
              : `Bug ready for review: ${bugKey}`,
        message: `${user.name ?? user.email} updated "${existing.title}" to ${parsed.data}.`,
        type,
        priority: toNotificationPriority(existing.priority),
        projectId: existing.projectId,
        issueId: existing.id,
      });
    }
  });

  revalidateBugPaths(existing.id, existing.projectId);
  return { success: true };
}

export async function addBugCommentAction(
  _prevState: BugActionState,
  formData: FormData
): Promise<BugActionState> {
  const user = await requireAuth();

  const parsed = addBugCommentSchema.safeParse({
    bugId: formData.get("bugId"),
    content: formData.get("content"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Comment cannot be empty." };
  }

  const existing = await prisma.issue.findFirst({
    where: { id: parsed.data.bugId, kind: IssueKind.BUG },
    select: {
      id: true,
      ticketKey: true,
      title: true,
      priority: true,
      projectId: true,
      reportedById: true,
      assignedToId: true,
      reviewerId: true,
      submittedById: true,
    },
  });

  if (!existing || !existing.projectId) {
    return { error: "Bug not found." };
  }

  const allowed = await canAccessProjectForBug(
    user.id,
    user.role,
    existing.projectId
  );
  if (!allowed) {
    return { error: "Only project members can comment on this bug." };
  }

  const bugKey = existing.ticketKey ?? existing.id.slice(0, 8).toUpperCase();

  await prisma.$transaction(async (tx) => {
    await tx.issueNote.create({
      data: {
        issueId: existing.id,
        authorId: user.id,
        content: parsed.data.content,
      },
    });

    await tx.issueHistory.create({
      data: {
        issueId: existing.id,
        actorId: user.id,
        field: "comment",
        action: `added a comment on ${bugKey}`,
      },
    });

    await tx.activity.create({
      data: {
        category: "Comment added",
        action: `commented on ${bugKey}`,
        description:
          parsed.data.content.length > 180
            ? `${parsed.data.content.slice(0, 177)}...`
            : parsed.data.content,
        actorId: user.id,
        projectId: existing.projectId,
        issueId: existing.id,
      },
    });

    const recipients = await getBugProjectRecipientIds(tx, existing.projectId!, [
      existing.reportedById,
      existing.assignedToId,
      existing.reviewerId,
      existing.submittedById,
    ]);
    await notifyUsers({
      db: tx,
      recipientIds: recipients,
      actorId: user.id,
      title: `New comment on ${bugKey}`,
      message: `${user.name ?? user.email} commented on "${existing.title}".`,
      type: NotificationType.COMMENT_ADDED,
      priority: toNotificationPriority(existing.priority),
      projectId: existing.projectId,
      issueId: existing.id,
    });
  });

  revalidateBugPaths(existing.id, existing.projectId);
  return { success: true, message: "Comment posted." };
}
