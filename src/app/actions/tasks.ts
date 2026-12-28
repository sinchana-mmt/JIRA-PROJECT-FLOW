"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  NotificationPriority,
  NotificationType,
  Role,
  TaskPriority,
  TaskStatus,
} from "@prisma/client";

function toNotificationPriority(priority: TaskPriority): NotificationPriority {
  if (priority === TaskPriority.URGENT) return NotificationPriority.URGENT;
  if (priority === TaskPriority.HIGH) return NotificationPriority.HIGH;
  if (priority === TaskPriority.MEDIUM) return NotificationPriority.MEDIUM;
  return NotificationPriority.LOW;
}
import { requireAuth, requireRole } from "@/lib/auth";
import { getActiveAdminIds, notifyUsers } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { generateNextIssueKey } from "@/lib/tasks";
import { canEmployeeTransitionStatus } from "@/lib/task-utils";
import {
  addTaskCommentSchema,
  createSubtaskSchema,
  createTaskSchema,
  reviewTaskSchema,
  taskPriorityEnum,
  taskStatusEnum,
  updateStoryDetailsSchema,
  updateStoryProgressSchema,
  updateTaskDeadlineSchema,
  updateTaskSchema,
} from "@/lib/validations/task";

export interface TaskFormState {
  success?: boolean;
  error?: string;
  message?: string;
  fieldErrors?: Record<string, string[]>;
}

function collectFieldErrors(
  issues: Array<{ path: PropertyKey[]; message: string }>
): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message];
  }
  return fieldErrors;
}

function formatDateLabel(date: Date | null): string {
  if (!date) return "None";
  return date.toISOString().slice(0, 10);
}

async function verifyAssigneeBelongsToProject(
  projectId: string,
  assigneeId: string | null
): Promise<{ valid: boolean; label: string | null }> {
  if (!assigneeId) {
    return { valid: true, label: null };
  }

  const membership = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId: assigneeId } },
    include: {
      user: { select: { id: true, name: true, email: true, role: true } },
    },
  });

  if (!membership || membership.user.role !== Role.EMPLOYEE) {
    return { valid: false, label: null };
  }

  return {
    valid: true,
    label: membership.user.name ?? membership.user.email,
  };
}

async function canCollaborateOnProject(
  userId: string,
  role: Role,
  projectId: string
): Promise<boolean> {
  if (role === Role.ADMIN) return true;
  const membership = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId } },
    select: { id: true },
  });
  return Boolean(membership);
}

async function calculateSubtaskProgressPct(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  parentTaskId: string
): Promise<{ total: number; done: number; percentage: number }> {
  const subtasks = await tx.task.findMany({
    where: { parentTaskId },
    select: { status: true },
  });
  const total = subtasks.length;
  const done = subtasks.filter((s) => s.status === TaskStatus.DONE).length;
  const percentage = total > 0 ? Math.round((done / total) * 100) : 0;
  return { total, done, percentage };
}

function revalidateTaskPaths(taskId?: string, projectId?: string) {
  revalidatePath("/admin", "layout");
  revalidatePath("/employee", "layout");
  revalidatePath("/admin");
  revalidatePath("/admin/tasks");
  revalidatePath("/admin/projects");
  revalidatePath("/admin/customers");
  revalidatePath("/admin/history");
  revalidatePath("/admin/employees");
  revalidatePath("/admin/notifications");
  revalidatePath("/employee");
  revalidatePath("/employee/tasks");
  revalidatePath("/employee/projects");
  revalidatePath("/employee/customers");
  revalidatePath("/employee/history");
  revalidatePath("/employee/notifications");
  if (projectId) {
    revalidatePath(`/admin/projects/${projectId}`);
    revalidatePath(`/employee/projects/${projectId}`);
  }
  if (taskId) {
    revalidatePath(`/admin/tasks/${taskId}`);
    revalidatePath(`/admin/tasks/${taskId}/edit`);
    revalidatePath(`/employee/tasks/${taskId}`);
  }
}

/**
 * Creates a task with an atomic unique issue key (PF-001, PF-002, ...).
 * Enforces project membership for assigneeId.
 */
export async function createTaskAction(
  _prevState: TaskFormState,
  formData: FormData
): Promise<TaskFormState> {
  const admin = await requireRole(Role.ADMIN);

  const parsed = createTaskSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description") ?? "",
    projectId: formData.get("projectId"),
    branchId: String(formData.get("branchId") ?? ""),
    assigneeId: formData.get("assigneeId") ?? "",
    priority: formData.get("priority") ?? "MEDIUM",
    status: formData.get("status") ?? "TODO",
    startDate: String(formData.get("startDate") ?? ""),
    dueDate: String(formData.get("dueDate") ?? ""),
    progress: formData.get("progress") ?? 0,
    syncProgressWithSubtasks: formData.get("syncProgressWithSubtasks") === "on" || formData.get("syncProgressWithSubtasks") === "true",
    labels: String(formData.get("labels") ?? ""),
  });

  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields and try again.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const {
    title,
    description,
    projectId,
    branchId,
    assigneeId,
    priority,
    status,
    startDate,
    dueDate,
    progress,
    syncProgressWithSubtasks,
    labels,
  } = parsed.data;

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, name: true, customerId: true, branchId: true },
  });

  if (!project) {
    return {
      error: "Selected project does not exist.",
      fieldErrors: { projectId: ["Project not found."] },
    };
  }

  let verifiedBranchId: string | null = project.branchId ?? null;
  if (branchId) {
    if (!project.customerId) {
      return {
        error: "Link this project to a customer before assigning a branch.",
        fieldErrors: {
          branchId: ["This project has no linked customer."],
        },
      };
    }
    const branch = await prisma.customerBranch.findFirst({
      where: { id: branchId, customerId: project.customerId },
      select: { id: true },
    });
    if (!branch) {
      return {
        error: "Selected branch does not belong to the project's customer.",
        fieldErrors: {
          branchId: ["Select a branch belonging to the project's customer."],
        },
      };
    }
    verifiedBranchId = branch.id;
  }

  const assigneeCheck = await verifyAssigneeBelongsToProject(
    projectId,
    assigneeId
  );
  if (!assigneeCheck.valid) {
    return {
      error: "Selected employee must belong to the chosen project.",
      fieldErrors: {
        assigneeId: ["Assignee must be a member of the selected project."],
      },
    };
  }

  let createdTaskId: string;
  try {
    const created = await prisma.$transaction(async (tx) => {
      const issueKey = await generateNextIssueKey(tx);

      const task = await tx.task.create({
        data: {
          issueKey,
          title,
          description,
          projectId,
          branchId: verifiedBranchId,
          assigneeId,
          createdById: admin.id,
          priority,
          status,
          startDate,
          dueDate,
          progress,
          syncProgressWithSubtasks,
          labels,
          completedAt: status === TaskStatus.DONE ? new Date() : null,
          submittedAt: status === TaskStatus.IN_REVIEW ? new Date() : null,
        },
        select: { id: true, issueKey: true, title: true },
      });

      await tx.taskHistory.create({
        data: {
          taskId: task.id,
          actorId: admin.id,
          field: "created",
          action: `created story/task ${task.issueKey}`,
          newValue: status,
        },
      });

      await tx.activity.create({
        data: {
          category: "Story created",
          action: assigneeCheck.label
            ? `created ${task.issueKey} and assigned to ${assigneeCheck.label}`
            : `created ${task.issueKey}`,
          newValue: status,
          description: `"${task.title}" in ${project.name} (${progress}% progress)`,
          actorId: admin.id,
          customerId: project.customerId,
          branchId: verifiedBranchId,
          projectId,
          taskId: task.id,
        },
      });

      if (assigneeId) {
        await notifyUsers({
          db: tx,
          recipientIds: [assigneeId],
          actorId: admin.id,
          title: `New task assigned: ${task.issueKey}`,
          message: `${admin.name ?? admin.email} assigned you "${task.title}" in ${project.name}.`,
          type: NotificationType.TASK_ASSIGNED,
          priority: toNotificationPriority(priority),
          projectId,
          taskId: task.id,
        });
      }

      return task;
    });

    createdTaskId = created.id;
  } catch (error) {
    console.error("Create task error:", error);
    return { error: "Unable to create task right now. Please try again." };
  }

  revalidateTaskPaths(createdTaskId, projectId);
  redirect(`/admin/tasks/${createdTaskId}`);
}

/**
 * Updates full task details and records TaskHistory diffs for status, priority,
 * assignee, and deadline changes.
 */
export async function updateTaskAction(
  _prevState: TaskFormState,
  formData: FormData
): Promise<TaskFormState> {
  const admin = await requireRole(Role.ADMIN);

  const parsed = updateTaskSchema.safeParse({
    taskId: formData.get("taskId"),
    title: formData.get("title"),
    description: formData.get("description") ?? "",
    projectId: formData.get("projectId"),
    branchId: String(formData.get("branchId") ?? ""),
    assigneeId: formData.get("assigneeId") ?? "",
    priority: formData.get("priority") ?? "MEDIUM",
    status: formData.get("status") ?? "TODO",
    startDate: String(formData.get("startDate") ?? ""),
    dueDate: String(formData.get("dueDate") ?? ""),
    progress: formData.get("progress") ?? 0,
    syncProgressWithSubtasks: formData.get("syncProgressWithSubtasks") === "on" || formData.get("syncProgressWithSubtasks") === "true",
    labels: String(formData.get("labels") ?? ""),
  });

  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields and try again.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const {
    taskId,
    title,
    description,
    projectId,
    branchId,
    assigneeId,
    priority,
    status,
    startDate,
    dueDate,
    progress,
    syncProgressWithSubtasks,
    labels,
  } = parsed.data;

  const existing = await prisma.task.findUnique({
    where: { id: taskId },
    include: {
      assignee: { select: { name: true, email: true } },
    },
  });

  if (!existing) {
    return { error: "Task not found." };
  }

  const targetProject = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, customerId: true },
  });
  if (!targetProject) {
    return { error: "Selected project does not exist." };
  }

  let verifiedBranchId: string | null = null;
  if (branchId) {
    if (!targetProject.customerId) {
      return {
        error: "Link this project to a customer before assigning a branch.",
        fieldErrors: {
          branchId: ["This project has no linked customer."],
        },
      };
    }
    const branch = await prisma.customerBranch.findFirst({
      where: { id: branchId, customerId: targetProject.customerId },
      select: { id: true },
    });
    if (!branch) {
      return {
        error: "Selected branch does not belong to the project's customer.",
        fieldErrors: {
          branchId: ["Select a branch belonging to the project's customer."],
        },
      };
    }
    verifiedBranchId = branch.id;
  }

  const assigneeCheck = await verifyAssigneeBelongsToProject(
    projectId,
    assigneeId
  );
  if (!assigneeCheck.valid) {
    return {
      error: "Selected employee must belong to the chosen project.",
      fieldErrors: {
        assigneeId: ["Assignee must be a member of the selected project."],
      },
    };
  }

  try {
    await prisma.$transaction(async (tx) => {
      let resolvedProgress = progress;
      if (syncProgressWithSubtasks) {
        const sub = await calculateSubtaskProgressPct(tx, taskId);
        resolvedProgress = sub.percentage;
      }

      await tx.task.update({
        where: { id: taskId },
        data: {
          title,
          description,
          projectId,
          branchId: verifiedBranchId,
          assigneeId,
          priority,
          status,
          startDate,
          dueDate,
          progress: resolvedProgress,
          syncProgressWithSubtasks,
          labels,
          completedAt:
            status === TaskStatus.DONE
              ? existing.completedAt ?? new Date()
              : null,
          submittedAt:
            status === TaskStatus.IN_REVIEW
              ? existing.submittedAt ?? new Date()
              : existing.submittedAt,
        },
      });

      const historyEntries: Array<{
        field: string;
        action: string;
        oldValue: string | null;
        newValue: string | null;
      }> = [];

      if (existing.status !== status) {
        historyEntries.push({
          field: "status",
          action: "changed status",
          oldValue: existing.status,
          newValue: status,
        });
      }

      if (existing.priority !== priority) {
        historyEntries.push({
          field: "priority",
          action: "changed priority",
          oldValue: existing.priority,
          newValue: priority,
        });
      }

      if (existing.assigneeId !== assigneeId) {
        const oldAssignee = existing.assignee
          ? existing.assignee.name ?? existing.assignee.email
          : "Unassigned";
        historyEntries.push({
          field: "assignee",
          action: "reassigned task",
          oldValue: oldAssignee,
          newValue: assigneeCheck.label ?? "Unassigned",
        });
      }

      const oldDue = formatDateLabel(existing.dueDate);
      const newDue = formatDateLabel(dueDate);
      if (oldDue !== newDue) {
        historyEntries.push({
          field: "deadline",
          action: "updated deadline",
          oldValue: oldDue,
          newValue: newDue,
        });
      }

      if (historyEntries.length > 0) {
        await tx.taskHistory.createMany({
          data: historyEntries.map((entry) => ({
            taskId,
            actorId: admin.id,
            ...entry,
          })),
        });
      }

      await tx.activity.create({
        data: {
          category: "Story edited",
          action: `updated ${existing.issueKey} ("${title}")`,
          description:
            existing.title !== title
              ? `Title updated from "${existing.title}" to "${title}".`
              : undefined,
          actorId: admin.id,
          projectId,
          taskId,
        },
      });

      const stakeholderIds = assigneeId ? [assigneeId] : [];
      if (existing.assigneeId !== assigneeId && assigneeId) {
        await notifyUsers({
          db: tx,
          recipientIds: [assigneeId],
          actorId: admin.id,
          title: `Task reassigned: ${existing.issueKey}`,
          message: `${admin.name ?? admin.email} assigned "${title}" to you.`,
          type: NotificationType.TASK_REASSIGNED,
          priority: toNotificationPriority(priority),
          projectId,
          taskId,
        });
      }
      if (existing.priority !== priority && stakeholderIds.length > 0) {
        await notifyUsers({
          db: tx,
          recipientIds: stakeholderIds,
          actorId: admin.id,
          title: `Priority changed on ${existing.issueKey}`,
          message: `Priority updated from ${existing.priority} to ${priority} for "${title}".`,
          type: NotificationType.TASK_PRIORITY_CHANGED,
          priority: toNotificationPriority(priority),
          projectId,
          taskId,
        });
      }
      if (oldDue !== newDue && stakeholderIds.length > 0) {
        await notifyUsers({
          db: tx,
          recipientIds: stakeholderIds,
          actorId: admin.id,
          title: `Deadline updated on ${existing.issueKey}`,
          message: `Deadline changed from ${oldDue} to ${newDue} for "${title}".`,
          type: NotificationType.TASK_DEADLINE_CHANGED,
          projectId,
          taskId,
        });
      }
    });
  } catch (error) {
    console.error("Update task error:", error);
    return { error: "Unable to update task right now. Please try again." };
  }

  revalidateTaskPaths(taskId, projectId);
  return { success: true, message: "Task updated successfully." };
}

/**
 * Reassigns a task to a project member (ADMIN only).
 */
export async function reassignTaskAction(
  taskId: string,
  assigneeId: string | null
): Promise<{ success: boolean; error?: string }> {
  const admin = await requireRole(Role.ADMIN);

  const existing = await prisma.task.findUnique({
    where: { id: taskId },
    include: {
      assignee: { select: { name: true, email: true } },
    },
  });

  if (!existing) return { success: false, error: "Task not found." };

  const normalizedAssignee = assigneeId?.trim() || null;
  const check = await verifyAssigneeBelongsToProject(
    existing.projectId,
    normalizedAssignee
  );
  if (!check.valid) {
    return {
      success: false,
      error: "Selected employee is not a member of this project.",
    };
  }

  if (existing.assigneeId === normalizedAssignee) {
    return { success: true };
  }

  const oldName = existing.assignee
    ? existing.assignee.name ?? existing.assignee.email
    : "Unassigned";
  const newName = check.label ?? "Unassigned";

  await prisma.$transaction(async (tx) => {
    await tx.task.update({
      where: { id: taskId },
      data: { assigneeId: normalizedAssignee },
    });

    await tx.taskHistory.create({
      data: {
        taskId,
        actorId: admin.id,
        field: "assignee",
        action: "reassigned task",
        oldValue: oldName,
        newValue: newName,
      },
    });

    await tx.activity.create({
      data: {
        category: "Assignee changed",
        action: `reassigned ${existing.issueKey}`,
        oldValue: oldName,
        newValue: newName,
        description: `Assignee updated for "${existing.title}".`,
        actorId: admin.id,
        projectId: existing.projectId,
        taskId,
      },
    });

    if (normalizedAssignee) {
      await notifyUsers({
        db: tx,
        recipientIds: [normalizedAssignee],
        actorId: admin.id,
        title: `Task reassigned: ${existing.issueKey}`,
        message: `${admin.name ?? admin.email} reassigned "${existing.title}" to you.`,
        type: NotificationType.TASK_REASSIGNED,
        priority: toNotificationPriority(existing.priority),
        projectId: existing.projectId,
        taskId,
      });
    }
  });

  revalidateTaskPaths(taskId, existing.projectId);
  return { success: true };
}

/**
 * Changes task priority (ADMIN only).
 */
export async function changeTaskPriorityAction(
  taskId: string,
  nextPriority: TaskPriority
): Promise<{ success: boolean; error?: string }> {
  const admin = await requireRole(Role.ADMIN);

  const parsed = taskPriorityEnum.safeParse(nextPriority);
  if (!parsed.success) {
    return { success: false, error: "Invalid priority value." };
  }

  const existing = await prisma.task.findUnique({
    where: { id: taskId },
    select: {
      id: true,
      issueKey: true,
      title: true,
      priority: true,
      projectId: true,
      assigneeId: true,
    },
  });

  if (!existing) return { success: false, error: "Task not found." };
  if (existing.priority === parsed.data) return { success: true };

  await prisma.$transaction(async (tx) => {
    await tx.task.update({
      where: { id: taskId },
      data: { priority: parsed.data },
    });

    await tx.taskHistory.create({
      data: {
        taskId,
        actorId: admin.id,
        field: "priority",
        action: "changed priority",
        oldValue: existing.priority,
        newValue: parsed.data,
      },
    });

    await tx.activity.create({
      data: {
        category: "Priority changed",
        action: `changed priority of ${existing.issueKey}`,
        oldValue: existing.priority,
        newValue: parsed.data,
        description: `Priority updated for "${existing.title}".`,
        actorId: admin.id,
        projectId: existing.projectId,
        taskId,
      },
    });

    if (existing.assigneeId) {
      await notifyUsers({
        db: tx,
        recipientIds: [existing.assigneeId],
        actorId: admin.id,
        title: `Priority updated: ${existing.issueKey}`,
        message: `Priority for "${existing.title}" changed from ${existing.priority} to ${parsed.data}.`,
        type: NotificationType.TASK_PRIORITY_CHANGED,
        priority: toNotificationPriority(parsed.data),
        projectId: existing.projectId,
        taskId,
      });
    }
  });

  revalidateTaskPaths(taskId, existing.projectId);
  return { success: true };
}

/**
 * Updates task deadline (ADMIN only).
 */
export async function changeTaskDeadlineAction(
  taskId: string,
  dueDateRaw: string
): Promise<{ success: boolean; error?: string }> {
  const admin = await requireRole(Role.ADMIN);

  const parsed = updateTaskDeadlineSchema.safeParse({
    taskId,
    dueDate: dueDateRaw,
  });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid deadline.",
    };
  }

  const existing = await prisma.task.findUnique({
    where: { id: taskId },
    select: {
      id: true,
      issueKey: true,
      title: true,
      dueDate: true,
      projectId: true,
      assigneeId: true,
    },
  });

  if (!existing) return { success: false, error: "Task not found." };

  const oldDue = formatDateLabel(existing.dueDate);
  const newDue = formatDateLabel(parsed.data.dueDate);
  if (oldDue === newDue) return { success: true };

  await prisma.$transaction(async (tx) => {
    await tx.task.update({
      where: { id: taskId },
      data: { dueDate: parsed.data.dueDate },
    });

    await tx.taskHistory.create({
      data: {
        taskId,
        actorId: admin.id,
        field: "deadline",
        action: "updated deadline",
        oldValue: oldDue,
        newValue: newDue,
      },
    });

    await tx.activity.create({
      data: {
        category: "Story edited",
        action: `updated due date for ${existing.issueKey}`,
        oldValue: oldDue,
        newValue: newDue,
        description: `Due date updated for "${existing.title}".`,
        actorId: admin.id,
        projectId: existing.projectId,
        taskId,
      },
    });

    if (existing.assigneeId) {
      await notifyUsers({
        db: tx,
        recipientIds: [existing.assigneeId],
        actorId: admin.id,
        title: `Deadline updated: ${existing.issueKey}`,
        message: `Deadline for "${existing.title}" changed from ${oldDue} to ${newDue}.`,
        type: NotificationType.TASK_DEADLINE_CHANGED,
        projectId: existing.projectId,
        taskId,
      });
    }
  });

  revalidateTaskPaths(taskId, existing.projectId);
  return { success: true };
}

/**
 * Updates task status (ADMIN only). Records TaskHistory and Activity.
 */
export async function changeTaskStatusAction(
  taskId: string,
  nextStatus: TaskStatus
): Promise<{ success: boolean; error?: string }> {
  const admin = await requireRole(Role.ADMIN);

  const parsed = taskStatusEnum.safeParse(nextStatus);
  if (!parsed.success) {
    return { success: false, error: "Invalid task status." };
  }

  const existing = await prisma.task.findUnique({
    where: { id: taskId },
    select: {
      id: true,
      issueKey: true,
      status: true,
      projectId: true,
      submittedAt: true,
    },
  });

  if (!existing) return { success: false, error: "Task not found." };
  if (existing.status === parsed.data) return { success: true };

  await prisma.$transaction(async (tx) => {
    await tx.task.update({
      where: { id: taskId },
      data: {
        status: parsed.data,
        completedAt: parsed.data === TaskStatus.DONE ? new Date() : null,
        submittedAt:
          parsed.data === TaskStatus.IN_REVIEW
            ? existing.submittedAt ?? new Date()
            : existing.submittedAt,
      },
    });

    await tx.taskHistory.create({
      data: {
        taskId,
        actorId: admin.id,
        field: "status",
        action: "changed status",
        oldValue: existing.status,
        newValue: parsed.data,
      },
    });

    await tx.activity.create({
      data: {
        category: "Status changed",
        action: `changed status of ${existing.issueKey}`,
        oldValue: existing.status,
        newValue: parsed.data,
        description:
          parsed.data === TaskStatus.DONE
            ? `Marked ${existing.issueKey} as Done.`
            : `Updated status to ${parsed.data}.`,
        actorId: admin.id,
        projectId: existing.projectId,
        taskId,
      },
    });
  });

  revalidateTaskPaths(taskId, existing.projectId);
  return { success: true };
}

/**
 * Admin review action for tasks in IN_REVIEW:
 * Approve -> DONE, or Request Changes -> IN_PROGRESS with review feedback.
 */
export async function reviewTaskAction(
  _prevState: TaskFormState,
  formData: FormData
): Promise<TaskFormState> {
  const admin = await requireRole(Role.ADMIN);

  const parsed = reviewTaskSchema.safeParse({
    taskId: formData.get("taskId"),
    decision: formData.get("decision"),
    reviewNote: formData.get("reviewNote") ?? "",
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid review submission.",
    };
  }

  const { taskId, decision, reviewNote } = parsed.data;

  const existing = await prisma.task.findUnique({
    where: { id: taskId },
    select: {
      id: true,
      issueKey: true,
      title: true,
      status: true,
      projectId: true,
      assigneeId: true,
    },
  });

  if (!existing) {
    return { error: "Task not found." };
  }

  if (existing.status !== TaskStatus.IN_REVIEW) {
    return { error: "Only tasks in IN_REVIEW status can be reviewed." };
  }

  const nextStatus =
    decision === "approve" ? TaskStatus.DONE : TaskStatus.IN_PROGRESS;

  await prisma.$transaction(async (tx) => {
    await tx.task.update({
      where: { id: taskId },
      data: {
        status: nextStatus,
        reviewedAt: new Date(),
        reviewNote,
        completedAt: decision === "approve" ? new Date() : null,
      },
    });

    await tx.taskHistory.create({
      data: {
        taskId,
        actorId: admin.id,
        field: "status",
        action:
          decision === "approve"
            ? "approved submission"
            : "requested changes",
        oldValue: existing.status,
        newValue: nextStatus,
      },
    });

    await tx.activity.create({
      data: {
        category:
          decision === "approve" ? "Review approved" : "Changes requested",
        action:
          decision === "approve"
            ? `approved ${existing.issueKey}`
            : `requested changes on ${existing.issueKey}`,
        oldValue: existing.status,
        newValue: nextStatus,
        description: reviewNote ?? undefined,
        actorId: admin.id,
        projectId: existing.projectId,
        taskId,
      },
    });

    if (existing.assigneeId) {
      await notifyUsers({
        db: tx,
        recipientIds: [existing.assigneeId],
        actorId: admin.id,
        title:
          decision === "approve"
            ? `Task approved: ${existing.issueKey}`
            : `Changes requested: ${existing.issueKey}`,
        message:
          decision === "approve"
            ? `${admin.name ?? admin.email} approved "${existing.title}" and marked it Done.`
            : `${admin.name ?? admin.email} sent "${existing.title}" back to In Progress.${reviewNote ? ` Note: ${reviewNote}` : ""}`,
        type:
          decision === "approve"
            ? NotificationType.TASK_APPROVED
            : NotificationType.TASK_CHANGES_REQUESTED,
        projectId: existing.projectId,
        taskId,
      });
    }
  });

  revalidateTaskPaths(taskId, existing.projectId);
  return {
    success: true,
    message:
      decision === "approve"
        ? "Task approved and marked as Done."
        : "Task returned to In Progress for changes.",
  };
}

/**
 * Deletes a task safely (ADMIN only). Prevents deleting completed or submitted tasks
 * so audit/work history is never destroyed.
 */
export async function deleteTaskAction(
  taskId: string
): Promise<{ success: boolean; error?: string }> {
  const admin = await requireRole(Role.ADMIN);

  const existing = await prisma.task.findUnique({
    where: { id: taskId },
    select: {
      id: true,
      issueKey: true,
      title: true,
      status: true,
      projectId: true,
      _count: { select: { comments: true } },
    },
  });

  if (!existing) {
    return { success: false, error: "Task not found." };
  }

  if (
    existing.status === TaskStatus.DONE ||
    existing.status === TaskStatus.IN_REVIEW
  ) {
    return {
      success: false,
      error:
        "Submitted or completed tasks cannot be deleted to preserve work and review history.",
    };
  }

  await prisma.$transaction(async (tx) => {
    await tx.task.delete({ where: { id: taskId } });

    await tx.activity.create({
      data: {
        category: "Task status updated",
        action: `deleted task ${existing.issueKey} ("${existing.title}")`,
        actorId: admin.id,
        projectId: existing.projectId,
      },
    });
  });

  revalidateTaskPaths(undefined, existing.projectId);
  return { success: true };
}

/**
 * Employee workflow action: allows the assigned employee to start work
 * (TODO -> IN_PROGRESS) or submit for review (IN_PROGRESS -> IN_REVIEW).
 * Employees cannot mark DONE or change priority, assignee, or deadline.
 */
export async function employeeUpdateTaskStatusAction(
  taskId: string,
  nextStatus: TaskStatus
): Promise<{ success: boolean; error?: string }> {
  const user = await requireAuth();

  if (user.role !== Role.EMPLOYEE) {
    return { success: false, error: "Use admin status controls instead." };
  }

  const parsed = taskStatusEnum.safeParse(nextStatus);
  if (!parsed.success) {
    return { success: false, error: "Invalid task status." };
  }

  const existing = await prisma.task.findUnique({
    where: { id: taskId },
    select: {
      id: true,
      issueKey: true,
      title: true,
      status: true,
      assigneeId: true,
      createdById: true,
      projectId: true,
    },
  });

  if (!existing || existing.assigneeId !== user.id) {
    return { success: false, error: "You are not assigned to this task." };
  }

  if (!canEmployeeTransitionStatus(existing.status, parsed.data)) {
    return {
      success: false,
      error:
        "Employees can only move active tasks between To Do, In Progress, and In Review.",
    };
  }

  const isSubmittingForReview = parsed.data === TaskStatus.IN_REVIEW;
  const isReturningToProgress =
    existing.status === TaskStatus.IN_REVIEW &&
    parsed.data === TaskStatus.IN_PROGRESS;

  await prisma.$transaction(async (tx) => {
    await tx.task.update({
      where: { id: taskId },
      data: {
        status: parsed.data,
        submittedAt: isSubmittingForReview ? new Date() : undefined,
      },
    });

    await tx.taskHistory.create({
      data: {
        taskId,
        actorId: user.id,
        field: "status",
        action: isSubmittingForReview
          ? "submitted task for review"
          : isReturningToProgress
            ? "moved task back to In Progress"
            : "started work",
        oldValue: existing.status,
        newValue: parsed.data,
      },
    });

    await tx.activity.create({
      data: {
        category: isSubmittingForReview
          ? "Review submitted"
          : "Status changed",
        action: isSubmittingForReview
          ? `submitted ${existing.issueKey} for review`
          : `moved ${existing.issueKey} to ${parsed.data}`,
        oldValue: existing.status,
        newValue: parsed.data,
        description: isSubmittingForReview
          ? `Story "${existing.title}" submitted for review.`
          : undefined,
        actorId: user.id,
        projectId: existing.projectId,
        taskId,
      },
    });

    if (isSubmittingForReview) {
      const adminIds = await getActiveAdminIds(tx);
      await notifyUsers({
        db: tx,
        recipientIds: [...adminIds, existing.createdById],
        actorId: user.id,
        title: `Submitted for review: ${existing.issueKey}`,
        message: `${user.name ?? user.email} submitted "${existing.title}" for review.`,
        type: NotificationType.TASK_SUBMITTED_FOR_REVIEW,
        projectId: existing.projectId,
        taskId,
      });
    }
  });

  revalidateTaskPaths(taskId, existing.projectId);
  return { success: true };
}

/**
 * Allows the assigned employee to cleanly update task progress, post a work update comment,
 * and/or submit an IN_PROGRESS task for administrator review from Work Actions.
 */
export async function employeeSubmitWorkUpdateAction(input: {
  taskId: string;
  progress?: number;
  comment?: string;
  submitForReview?: boolean;
}): Promise<{ success: boolean; error?: string; message?: string }> {
  const user = await requireAuth();

  if (user.role !== Role.EMPLOYEE) {
    return { success: false, error: "Use admin task controls instead." };
  }

  const trimmedComment = (input.comment ?? "").trim();
  if (trimmedComment.length > 0) {
    const commentCheck = addTaskCommentSchema.safeParse({
      taskId: input.taskId,
      content: trimmedComment,
    });
    if (!commentCheck.success) {
      return {
        success: false,
        error: commentCheck.error.issues[0]?.message ?? "Invalid work update comment.",
      };
    }
  }

  let requestedProgress: number | undefined;
  if (typeof input.progress === "number") {
    const progressCheck = updateStoryProgressSchema.safeParse({
      taskId: input.taskId,
      progress: input.progress,
    });
    if (!progressCheck.success) {
      return {
        success: false,
        error: progressCheck.error.issues[0]?.message ?? "Progress must be between 0% and 100%.",
      };
    }
    requestedProgress = progressCheck.data.progress;
  }

  const existing = await prisma.task.findUnique({
    where: { id: input.taskId },
    select: {
      id: true,
      issueKey: true,
      title: true,
      status: true,
      progress: true,
      syncProgressWithSubtasks: true,
      assigneeId: true,
      createdById: true,
      projectId: true,
    },
  });

  if (!existing || existing.assigneeId !== user.id) {
    return { success: false, error: "You are not assigned to this task." };
  }

  const wantsReview = Boolean(input.submitForReview);
  if (wantsReview && !canEmployeeTransitionStatus(existing.status, TaskStatus.IN_REVIEW)) {
    return {
      success: false,
      error: "Only tasks currently In Progress can be submitted for review.",
    };
  }

  const canChangeProgress =
    existing.status === TaskStatus.IN_PROGRESS &&
    !existing.syncProgressWithSubtasks &&
    typeof requestedProgress === "number" &&
    requestedProgress !== existing.progress;

  const hasComment = trimmedComment.length > 0;

  if (!wantsReview && !canChangeProgress && !hasComment) {
    return {
      success: false,
      error: "Adjust progress or enter a work update comment before saving.",
    };
  }

  if (existing.status === TaskStatus.TODO && !wantsReview && !hasComment) {
    return {
      success: false,
      error: "Start work first before updating task progress.",
    };
  }

  await prisma.$transaction(async (tx) => {
    const updateData: {
      progress?: number;
      status?: TaskStatus;
      submittedAt?: Date;
    } = {};

    if (canChangeProgress && typeof requestedProgress === "number") {
      updateData.progress = requestedProgress;
    }
    if (wantsReview) {
      updateData.status = TaskStatus.IN_REVIEW;
      updateData.submittedAt = new Date();
    }

    if (Object.keys(updateData).length > 0) {
      await tx.task.update({
        where: { id: existing.id },
        data: updateData,
      });
    }

    if (canChangeProgress && typeof requestedProgress === "number") {
      await tx.taskHistory.create({
        data: {
          taskId: existing.id,
          actorId: user.id,
          field: "progress",
          action: "changed progress",
          oldValue: `${existing.progress}%`,
          newValue: `${requestedProgress}%`,
        },
      });

      await tx.activity.create({
        data: {
          category: "Progress changed",
          action: `updated progress on ${existing.issueKey}`,
          oldValue: `${existing.progress}%`,
          newValue: `${requestedProgress}%`,
          description: `Task progress updated to ${requestedProgress}%.`,
          actorId: user.id,
          projectId: existing.projectId,
          taskId: existing.id,
        },
      });
    }

    if (hasComment) {
      await tx.taskComment.create({
        data: {
          taskId: existing.id,
          authorId: user.id,
          content: trimmedComment,
        },
      });

      await tx.activity.create({
        data: {
          category: "Comment added",
          action: `commented on ${existing.issueKey}`,
          description:
            trimmedComment.length > 180
              ? `${trimmedComment.slice(0, 177)}...`
              : trimmedComment,
          actorId: user.id,
          projectId: existing.projectId,
          taskId: existing.id,
        },
      });
    }

    const adminIds = await getActiveAdminIds(tx);
    const recipients = [...adminIds, existing.createdById];

    if (wantsReview) {
      await tx.taskHistory.create({
        data: {
          taskId: existing.id,
          actorId: user.id,
          field: "status",
          action: "submitted task for review",
          oldValue: existing.status,
          newValue: TaskStatus.IN_REVIEW,
        },
      });

      await tx.activity.create({
        data: {
          category: "Review submitted",
          action: `submitted ${existing.issueKey} for review`,
          oldValue: existing.status,
          newValue: TaskStatus.IN_REVIEW,
          description: hasComment
            ? trimmedComment.length > 180
              ? `${trimmedComment.slice(0, 177)}...`
              : trimmedComment
            : `Story "${existing.title}" submitted for review.`,
          actorId: user.id,
          projectId: existing.projectId,
          taskId: existing.id,
        },
      });

      await notifyUsers({
        db: tx,
        recipientIds: recipients,
        actorId: user.id,
        title: `Submitted for review: ${existing.issueKey}`,
        message: hasComment
          ? `${user.name ?? user.email} submitted "${existing.title}" for review: "${trimmedComment.slice(0, 120)}${trimmedComment.length > 120 ? "..." : ""}"`
          : `${user.name ?? user.email} submitted "${existing.title}" for review.`,
        type: NotificationType.TASK_SUBMITTED_FOR_REVIEW,
        projectId: existing.projectId,
        taskId: existing.id,
      });
    } else if (hasComment) {
      await notifyUsers({
        db: tx,
        recipientIds: recipients,
        actorId: user.id,
        title: `Work update on ${existing.issueKey}`,
        message: `${user.name ?? user.email} posted an update on "${existing.title}": "${trimmedComment.slice(0, 120)}${trimmedComment.length > 120 ? "..." : ""}"`,
        type: NotificationType.COMMENT_ADDED,
        priority: NotificationPriority.LOW,
        projectId: existing.projectId,
        taskId: existing.id,
      });
    }
  });

  revalidateTaskPaths(existing.id, existing.projectId);

  return {
    success: true,
    message: wantsReview
      ? "Task submitted for review."
      : hasComment && canChangeProgress
        ? "Progress and work update saved."
        : hasComment
          ? "Work update posted to comments."
          : `Progress saved (${requestedProgress}%).`,
  };
}

/**
 * Permitted employee task editor for Employee My Tasks:
 * Allows assigned employees to edit title, description, labels, and optionally log a work note,
 * while preventing edits to project ownership, assignee, administrative priority, or deadlines.
 */
export async function employeeUpdateTaskDetailsAction(input: {
  taskId: string;
  title: string;
  description: string;
  labels?: string;
  workNote?: string;
}): Promise<{ success: boolean; error?: string; message?: string }> {
  const user = await requireAuth();

  if (user.role !== Role.EMPLOYEE) {
    return { success: false, error: "Use admin task edit controls instead." };
  }

  const trimmedTitle = input.title.trim();
  if (trimmedTitle.length < 2 || trimmedTitle.length > 160) {
    return {
      success: false,
      error: "Task title must be between 2 and 160 characters.",
    };
  }

  const trimmedDescription = input.description.trim();
  if (trimmedDescription.length > 4000) {
    return {
      success: false,
      error: "Description must be 4000 characters or fewer.",
    };
  }
  const normalizedDescription =
    trimmedDescription.length > 0 ? trimmedDescription : null;

  const trimmedWorkNote = (input.workNote ?? "").trim();
  if (trimmedWorkNote.length > 0) {
    const noteCheck = addTaskCommentSchema.safeParse({
      taskId: input.taskId,
      content: trimmedWorkNote,
    });
    if (!noteCheck.success) {
      return {
        success: false,
        error: noteCheck.error.issues[0]?.message ?? "Invalid work note.",
      };
    }
  }

  const existing = await prisma.task.findUnique({
    where: { id: input.taskId },
    select: {
      id: true,
      issueKey: true,
      title: true,
      description: true,
      labels: true,
      assigneeId: true,
      createdById: true,
      projectId: true,
    },
  });

  if (!existing || existing.assigneeId !== user.id) {
    return {
      success: false,
      error: "You can only edit tasks assigned to you.",
    };
  }

  const parsedLabels =
    input.labels !== undefined
      ? Array.from(
          new Set(
            input.labels
              .split(",")
              .map((item) => item.trim())
              .filter((item) => item.length > 0)
              .map((item) => item.slice(0, 24))
          )
        ).slice(0, 10)
      : existing.labels;

  const titleChanged = existing.title !== trimmedTitle;
  const descriptionChanged = existing.description !== normalizedDescription;
  const labelsChanged =
    JSON.stringify(existing.labels) !== JSON.stringify(parsedLabels);
  const hasWorkNote = trimmedWorkNote.length > 0;

  if (!titleChanged && !descriptionChanged && !labelsChanged && !hasWorkNote) {
    return {
      success: false,
      error: "No changes to save.",
    };
  }

  await prisma.$transaction(async (tx) => {
    if (titleChanged || descriptionChanged || labelsChanged) {
      await tx.task.update({
        where: { id: existing.id },
        data: {
          title: trimmedTitle,
          description: normalizedDescription,
          labels: parsedLabels,
        },
      });
    }

    if (titleChanged) {
      await tx.taskHistory.create({
        data: {
          taskId: existing.id,
          actorId: user.id,
          field: "title",
          action: "updated task title",
          oldValue: existing.title,
          newValue: trimmedTitle,
        },
      });
    }

    if (descriptionChanged) {
      await tx.taskHistory.create({
        data: {
          taskId: existing.id,
          actorId: user.id,
          field: "description",
          action: "updated task description",
          oldValue: existing.description ? "(previous description)" : "None",
          newValue: normalizedDescription ? "(updated description)" : "Cleared",
        },
      });
    }

    if (titleChanged || descriptionChanged || labelsChanged) {
      await tx.activity.create({
        data: {
          category: "Task edited",
          action: `updated task details on ${existing.issueKey}`,
          oldValue: titleChanged ? existing.title : null,
          newValue: titleChanged ? trimmedTitle : null,
          description: descriptionChanged
            ? "Updated task title, description, or tags."
            : `Updated task "${trimmedTitle}".`,
          actorId: user.id,
          projectId: existing.projectId,
          taskId: existing.id,
        },
      });
    }

    if (hasWorkNote) {
      await tx.taskComment.create({
        data: {
          taskId: existing.id,
          authorId: user.id,
          content: trimmedWorkNote,
        },
      });

      await tx.activity.create({
        data: {
          category: "Comment added",
          action: `added a work note on ${existing.issueKey}`,
          description:
            trimmedWorkNote.length > 180
              ? `${trimmedWorkNote.slice(0, 177)}...`
              : trimmedWorkNote,
          actorId: user.id,
          projectId: existing.projectId,
          taskId: existing.id,
        },
      });

      const adminIds = await getActiveAdminIds(tx);
      await notifyUsers({
        db: tx,
        recipientIds: [...adminIds, existing.createdById],
        actorId: user.id,
        title: `Work update on ${existing.issueKey}: ${trimmedTitle}`,
        message: `${user.name ?? user.email} posted an update on "${trimmedTitle}": ${trimmedWorkNote.slice(0, 140)}${trimmedWorkNote.length > 140 ? "..." : ""}`,
        type: NotificationType.COMMENT_ADDED,
        priority: NotificationPriority.LOW,
        projectId: existing.projectId,
        taskId: existing.id,
      });
    }
  });

  revalidateTaskPaths(existing.id, existing.projectId);
  return {
    success: true,
    message: "Task details saved.",
  };
}

/**
 * Adds a comment to a task. Permitted for ADMIN or authorized project/task members.
 */
export async function addTaskCommentAction(
  _prevState: TaskFormState,
  formData: FormData
): Promise<TaskFormState> {
  const user = await requireAuth();

  const parsed = addTaskCommentSchema.safeParse({
    taskId: formData.get("taskId"),
    content: formData.get("content"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid comment.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const { taskId, content } = parsed.data;

  const task = await prisma.task.findFirst({
    where: {
      id: taskId,
      ...(user.role === Role.EMPLOYEE
        ? {
            OR: [
              { assigneeId: user.id },
              { project: { members: { some: { userId: user.id } } } },
            ],
          }
        : {}),
    },
    select: {
      id: true,
      issueKey: true,
      title: true,
      projectId: true,
      assigneeId: true,
      createdById: true,
    },
  });

  if (!task) {
    return { error: "You are not authorized to comment on this task." };
  }

  await prisma.$transaction(async (tx) => {
    await tx.taskComment.create({
      data: {
        taskId,
        authorId: user.id,
        content,
      },
    });

    await tx.activity.create({
      data: {
        category: "Comment added",
        action: `commented on ${task.issueKey}`,
        description: content.length > 180 ? `${content.slice(0, 177)}...` : content,
        actorId: user.id,
        projectId: task.projectId,
        taskId,
      },
    });

    const adminIds = await getActiveAdminIds(tx);
    await notifyUsers({
      db: tx,
      recipientIds: [
        ...(task.assigneeId ? [task.assigneeId] : []),
        task.createdById,
        ...adminIds,
      ],
      actorId: user.id,
      title: `New comment on ${task.issueKey}`,
      message: `${user.name ?? user.email} commented on "${task.title}".`,
      type: NotificationType.COMMENT_ADDED,
      projectId: task.projectId,
      taskId,
    });
  });

  revalidateTaskPaths(taskId, task.projectId);
  return { success: true, message: "Comment posted." };
}


/**
 * Collaborative Story editor for authorized project members and Admins.
 * Allows editing title, description, status, priority, progress (0-100%),
 * project-member assignee, start date, and due date. Saves immediately to PostgreSQL
 * and writes immutable entries to centralized Activity & TaskHistory.
 */
export async function updateStoryDetailsAction(
  _prevState: TaskFormState,
  formData: FormData
): Promise<TaskFormState> {
  const user = await requireAuth();

  const parsed = updateStoryDetailsSchema.safeParse({
    taskId: formData.get("taskId"),
    title: formData.get("title"),
    description: formData.get("description") ?? "",
    status: formData.get("status"),
    priority: formData.get("priority"),
    progress: formData.get("progress") ?? 0,
    assigneeId: formData.get("assigneeId") ?? "",
    startDate: String(formData.get("startDate") ?? ""),
    dueDate: String(formData.get("dueDate") ?? ""),
    syncProgressWithSubtasks:
      formData.get("syncProgressWithSubtasks") === "on" ||
      formData.get("syncProgressWithSubtasks") === "true",
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Please review the Story fields.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const {
    taskId,
    title,
    description,
    status,
    priority,
    progress,
    assigneeId,
    startDate,
    dueDate,
    syncProgressWithSubtasks,
  } = parsed.data;

  const existing = await prisma.task.findUnique({
    where: { id: taskId },
    include: {
      assignee: { select: { name: true, email: true } },
      project: { select: { id: true, name: true } },
    },
  });

  if (!existing) {
    return { error: "Story not found." };
  }

  const allowed = await canCollaborateOnProject(
    user.id,
    user.role,
    existing.projectId
  );
  if (!allowed) {
    return { error: "Only project members or an Admin can edit this Story." };
  }

  const assigneeCheck = await verifyAssigneeBelongsToProject(
    existing.projectId,
    assigneeId
  );
  if (!assigneeCheck.valid) {
    return {
      error: "Assignee must belong to this project.",
      fieldErrors: {
        assigneeId: ["Assignee must be a member of the selected project."],
      },
    };
  }

  await prisma.$transaction(async (tx) => {
    let resolvedProgress = progress;
    if (syncProgressWithSubtasks) {
      const sub = await calculateSubtaskProgressPct(tx, taskId);
      resolvedProgress = sub.percentage;
    }

    await tx.task.update({
      where: { id: taskId },
      data: {
        title,
        description,
        status,
        priority,
        progress: resolvedProgress,
        syncProgressWithSubtasks,
        assigneeId,
        startDate,
        dueDate,
        completedAt:
          status === TaskStatus.DONE
            ? existing.completedAt ?? new Date()
            : null,
        submittedAt:
          status === TaskStatus.IN_REVIEW
            ? existing.submittedAt ?? new Date()
            : existing.submittedAt,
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

    if (existing.title !== title || existing.description !== description) {
      diffs.push({
        category: "Story edited",
        field: "details",
        action: `edited Story ${existing.issueKey}`,
        oldValue: existing.title !== title ? existing.title : null,
        newValue: existing.title !== title ? title : null,
        description:
          existing.description !== description
            ? "Updated Story title or description."
            : `Renamed Story to "${title}".`,
      });
    }

    if (existing.progress !== resolvedProgress) {
      diffs.push({
        category: "Progress changed",
        field: "progress",
        action: `updated progress on ${existing.issueKey}`,
        oldValue: `${existing.progress}%`,
        newValue: `${resolvedProgress}%`,
        description: syncProgressWithSubtasks
          ? "Progress synchronized from linked subtasks."
          : "Manual Story progress updated.",
      });
    }

    if (existing.status !== status) {
      diffs.push({
        category:
          status === TaskStatus.IN_REVIEW
            ? "Review submitted"
            : status === TaskStatus.DONE
              ? "Status changed"
              : "Status changed",
        field: "status",
        action:
          status === TaskStatus.IN_REVIEW
            ? `submitted ${existing.issueKey} for review`
            : `changed status of ${existing.issueKey}`,
        oldValue: existing.status,
        newValue: status,
        description: `Status transitioned from ${existing.status} to ${status}.`,
      });
    }

    if (existing.priority !== priority) {
      diffs.push({
        category: "Priority changed",
        field: "priority",
        action: `changed priority of ${existing.issueKey}`,
        oldValue: existing.priority,
        newValue: priority,
      });
    }

    if (existing.assigneeId !== assigneeId) {
      const oldName = existing.assignee
        ? existing.assignee.name ?? existing.assignee.email
        : "Unassigned";
      const newName = assigneeCheck.label ?? "Unassigned";
      diffs.push({
        category: "Assignee changed",
        field: "assignee",
        action: `changed assignee of ${existing.issueKey}`,
        oldValue: oldName,
        newValue: newName,
      });
    }

    const oldStart = formatDateLabel(existing.startDate);
    const newStart = formatDateLabel(startDate);
    if (oldStart !== newStart) {
      diffs.push({
        category: "Story edited",
        field: "startDate",
        action: `updated start date of ${existing.issueKey}`,
        oldValue: oldStart,
        newValue: newStart,
      });
    }

    const oldDue = formatDateLabel(existing.dueDate);
    const newDue = formatDateLabel(dueDate);
    if (oldDue !== newDue) {
      diffs.push({
        category: "Story edited",
        field: "dueDate",
        action: `updated due date of ${existing.issueKey}`,
        oldValue: oldDue,
        newValue: newDue,
      });
    }

    if (diffs.length > 0) {
      await tx.taskHistory.createMany({
        data: diffs.map((d) => ({
          taskId,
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
          taskId,
        })),
      });
    }

    // Notify Story participants with deduplication
    const participantIds = [
      existing.createdById,
      ...(existing.assigneeId ? [existing.assigneeId] : []),
      ...(assigneeId ? [assigneeId] : []),
    ];

    if (existing.assigneeId !== assigneeId && assigneeId) {
      await notifyUsers({
        db: tx,
        recipientIds: [assigneeId],
        actorId: user.id,
        title: `Story assigned: ${existing.issueKey}`,
        message: `${user.name ?? user.email} assigned "${title}" to you.`,
        type: NotificationType.TASK_REASSIGNED,
        priority: toNotificationPriority(priority),
        projectId: existing.projectId,
        taskId,
        dedupePrefix: `story-assign:${taskId}:${assigneeId}:${Date.now()}`,
      });
    }

    if (existing.status !== status && status === TaskStatus.IN_REVIEW) {
      const adminIds = await getActiveAdminIds(tx);
      await notifyUsers({
        db: tx,
        recipientIds: [...adminIds, ...participantIds],
        actorId: user.id,
        title: `Story submitted for review: ${existing.issueKey}`,
        message: `${user.name ?? user.email} submitted "${title}" for review.`,
        type: NotificationType.TASK_SUBMITTED_FOR_REVIEW,
        priority: toNotificationPriority(priority),
        projectId: existing.projectId,
        taskId,
      });
    } else if (diffs.length > 0 && participantIds.length > 0) {
      await notifyUsers({
        db: tx,
        recipientIds: participantIds,
        actorId: user.id,
        title: `Story updated: ${existing.issueKey}`,
        message: `${user.name ?? user.email} updated "${title}" (${diffs
          .map((d) => d.category)
          .slice(0, 3)
          .join(", ")}).`,
        type: NotificationType.STORY_UPDATED,
        priority: toNotificationPriority(priority),
        projectId: existing.projectId,
        taskId,
      });
    }
  });

  revalidateTaskPaths(taskId, existing.projectId);
  return { success: true, message: "Story details saved to PostgreSQL." };
}

/**
 * Updates manual Story progress (0-100%) directly and logs Activity & TaskHistory.
 */
export async function updateStoryProgressAction(
  taskId: string,
  progressValue: number
): Promise<{ success: boolean; error?: string; progress?: number }> {
  const user = await requireAuth();

  const parsed = updateStoryProgressSchema.safeParse({
    taskId,
    progress: progressValue,
  });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Progress must be between 0 and 100.",
    };
  }

  const existing = await prisma.task.findUnique({
    where: { id: parsed.data.taskId },
    select: {
      id: true,
      issueKey: true,
      title: true,
      progress: true,
      syncProgressWithSubtasks: true,
      projectId: true,
      createdById: true,
      assigneeId: true,
      priority: true,
    },
  });

  if (!existing) {
    return { success: false, error: "Story not found." };
  }

  const allowed = await canCollaborateOnProject(
    user.id,
    user.role,
    existing.projectId
  );
  if (!allowed) {
    return {
      success: false,
      error: "Only project members or an Admin can update Story progress.",
    };
  }

  if (existing.syncProgressWithSubtasks) {
    return {
      success: false,
      error:
        "Disable subtask progress synchronization before manually overriding Story progress.",
    };
  }

  if (existing.progress === parsed.data.progress) {
    return { success: true, progress: existing.progress };
  }

  await prisma.$transaction(async (tx) => {
    await tx.task.update({
      where: { id: existing.id },
      data: { progress: parsed.data.progress },
    });

    await tx.taskHistory.create({
      data: {
        taskId: existing.id,
        actorId: user.id,
        field: "progress",
        action: "changed progress",
        oldValue: `${existing.progress}%`,
        newValue: `${parsed.data.progress}%`,
      },
    });

    await tx.activity.create({
      data: {
        category: "Progress changed",
        action: `updated progress on ${existing.issueKey}`,
        oldValue: `${existing.progress}%`,
        newValue: `${parsed.data.progress}%`,
        description: `Manual Story progress set to ${parsed.data.progress}%.`,
        actorId: user.id,
        projectId: existing.projectId,
        taskId: existing.id,
      },
    });

    await notifyUsers({
      db: tx,
      recipientIds: [
        existing.createdById,
        ...(existing.assigneeId ? [existing.assigneeId] : []),
      ],
      actorId: user.id,
      title: `Progress updated: ${existing.issueKey}`,
      message: `${user.name ?? user.email} updated "${existing.title}" progress from ${existing.progress}% to ${parsed.data.progress}%.`,
      type: NotificationType.STORY_UPDATED,
      priority: toNotificationPriority(existing.priority),
      projectId: existing.projectId,
      taskId: existing.id,
    });
  });

  revalidateTaskPaths(existing.id, existing.projectId);
  return { success: true, progress: parsed.data.progress };
}

/**
 * Toggles explicit Subtask -> Story progress synchronization.
 * When disabled, manual Story progress stays completely independent.
 */
export async function toggleStoryProgressSyncAction(
  taskId: string,
  sync: boolean
): Promise<{ success: boolean; error?: string; progress?: number }> {
  const user = await requireAuth();

  const existing = await prisma.task.findUnique({
    where: { id: taskId },
    select: {
      id: true,
      issueKey: true,
      progress: true,
      syncProgressWithSubtasks: true,
      projectId: true,
    },
  });

  if (!existing) {
    return { success: false, error: "Story not found." };
  }

  const allowed = await canCollaborateOnProject(
    user.id,
    user.role,
    existing.projectId
  );
  if (!allowed) {
    return {
      success: false,
      error: "Only project members or an Admin can update progress sync.",
    };
  }

  let nextProgress = existing.progress;

  await prisma.$transaction(async (tx) => {
    if (sync) {
      const sub = await calculateSubtaskProgressPct(tx, existing.id);
      nextProgress = sub.percentage;
    }

    await tx.task.update({
      where: { id: existing.id },
      data: {
        syncProgressWithSubtasks: sync,
        ...(sync ? { progress: nextProgress } : {}),
      },
    });

    await tx.activity.create({
      data: {
        category: "Story edited",
        action: sync
          ? `enabled subtask progress sync on ${existing.issueKey}`
          : `disabled subtask progress sync on ${existing.issueKey}`,
        oldValue: existing.syncProgressWithSubtasks ? "Synced" : "Manual",
        newValue: sync ? `Synced (${nextProgress}%)` : "Manual",
        description: sync
          ? "Story progress will now automatically reflect Subtask completion."
          : "Manual Story progress is now managed independently from Subtasks.",
        actorId: user.id,
        projectId: existing.projectId,
        taskId: existing.id,
      },
    });
  });

  revalidateTaskPaths(existing.id, existing.projectId);
  return { success: true, progress: nextProgress };
}

/**
 * Creates a linked Subtask under a Story (`parentTaskId`) and logs Activity on the Story.
 */
export async function createSubtaskAction(
  _prevState: TaskFormState,
  formData: FormData
): Promise<TaskFormState> {
  const user = await requireAuth();

  const parsed = createSubtaskSchema.safeParse({
    parentTaskId: formData.get("parentTaskId"),
    title: formData.get("title"),
    assigneeId: formData.get("assigneeId") ?? "",
    priority: formData.get("priority") ?? "MEDIUM",
    dueDate: String(formData.get("dueDate") ?? ""),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Please review the Subtask fields.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const { parentTaskId, title, assigneeId, priority, dueDate } = parsed.data;

  const parentStory = await prisma.task.findUnique({
    where: { id: parentTaskId },
    select: {
      id: true,
      issueKey: true,
      title: true,
      projectId: true,
      progress: true,
      syncProgressWithSubtasks: true,
    },
  });

  if (!parentStory) {
    return { error: "Parent Story not found." };
  }

  const allowed = await canCollaborateOnProject(
    user.id,
    user.role,
    parentStory.projectId
  );
  if (!allowed) {
    return { error: "Only project members or an Admin can add subtasks." };
  }

  const assigneeCheck = await verifyAssigneeBelongsToProject(
    parentStory.projectId,
    assigneeId
  );
  if (!assigneeCheck.valid) {
    return { error: "Subtask assignee must be a member of this project." };
  }

  await prisma.$transaction(async (tx) => {
    const issueKey = await generateNextIssueKey(tx);
    const created = await tx.task.create({
      data: {
        issueKey,
        title,
        projectId: parentStory.projectId,
        parentTaskId: parentStory.id,
        assigneeId,
        createdById: user.id,
        priority,
        status: TaskStatus.TODO,
        dueDate,
      },
      select: { id: true, issueKey: true, title: true },
    });

    if (parentStory.syncProgressWithSubtasks) {
      const sub = await calculateSubtaskProgressPct(tx, parentStory.id);
      await tx.task.update({
        where: { id: parentStory.id },
        data: { progress: sub.percentage },
      });
    }

    await tx.activity.create({
      data: {
        category: "Subtask created",
        action: `created subtask ${created.issueKey} on ${parentStory.issueKey}`,
        newValue: created.issueKey,
        description: `${created.title}${
          assigneeCheck.label ? ` (Assigned: ${assigneeCheck.label})` : ""
        }`,
        actorId: user.id,
        projectId: parentStory.projectId,
        taskId: parentStory.id,
      },
    });

    if (assigneeId) {
      await notifyUsers({
        db: tx,
        recipientIds: [assigneeId],
        actorId: user.id,
        title: `New subtask assigned: ${created.issueKey}`,
        message: `${user.name ?? user.email} assigned subtask "${created.title}" under ${parentStory.issueKey}.`,
        type: NotificationType.TASK_ASSIGNED,
        priority: toNotificationPriority(priority),
        projectId: parentStory.projectId,
        taskId: parentStory.id,
      });
    }
  });

  revalidateTaskPaths(parentStory.id, parentStory.projectId);
  return { success: true, message: "Subtask added." };
}

/**
 * Updates a linked Subtask status (`TODO` | `IN_PROGRESS` | `DONE`) and records
 * "Subtask completed" / status change on the parent Story's Activity & History.
 */
export async function toggleSubtaskStatusAction(
  subtaskId: string,
  nextStatus: TaskStatus
): Promise<{ success: boolean; error?: string }> {
  const user = await requireAuth();

  const parsed = taskStatusEnum.safeParse(nextStatus);
  if (!parsed.success) {
    return { success: false, error: "Invalid subtask status." };
  }

  const subtask = await prisma.task.findUnique({
    where: { id: subtaskId },
    select: {
      id: true,
      issueKey: true,
      title: true,
      status: true,
      projectId: true,
      parentTaskId: true,
      parentTask: {
        select: {
          id: true,
          issueKey: true,
          title: true,
          progress: true,
          syncProgressWithSubtasks: true,
          createdById: true,
          assigneeId: true,
        },
      },
    },
  });

  if (!subtask || !subtask.parentTaskId || !subtask.parentTask) {
    return { success: false, error: "Linked subtask not found." };
  }

  const allowed = await canCollaborateOnProject(
    user.id,
    user.role,
    subtask.projectId
  );
  if (!allowed) {
    return {
      success: false,
      error: "Only project members or an Admin can update subtasks.",
    };
  }

  if (subtask.status === parsed.data) {
    return { success: true };
  }

  const parentStory = subtask.parentTask;

  await prisma.$transaction(async (tx) => {
    await tx.task.update({
      where: { id: subtask.id },
      data: {
        status: parsed.data,
        completedAt: parsed.data === TaskStatus.DONE ? new Date() : null,
      },
    });

    if (parentStory.syncProgressWithSubtasks) {
      const sub = await calculateSubtaskProgressPct(tx, parentStory.id);
      await tx.task.update({
        where: { id: parentStory.id },
        data: { progress: sub.percentage },
      });
    }

    const isDone = parsed.data === TaskStatus.DONE;
    await tx.activity.create({
      data: {
        category: isDone ? "Subtask completed" : "Subtask updated",
        action: isDone
          ? `completed subtask ${subtask.issueKey}`
          : `updated subtask ${subtask.issueKey}`,
        oldValue: subtask.status,
        newValue: parsed.data,
        description: `${subtask.issueKey}: ${subtask.title}`,
        actorId: user.id,
        projectId: subtask.projectId,
        taskId: parentStory.id,
      },
    });

    if (isDone) {
      await notifyUsers({
        db: tx,
        recipientIds: [
          parentStory.createdById,
          ...(parentStory.assigneeId ? [parentStory.assigneeId] : []),
        ],
        actorId: user.id,
        title: `Subtask completed on ${parentStory.issueKey}`,
        message: `${user.name ?? user.email} completed "${subtask.title}".`,
        type: NotificationType.STORY_UPDATED,
        projectId: subtask.projectId,
        taskId: parentStory.id,
      });
    }
  });

  revalidateTaskPaths(subtask.parentTaskId, subtask.projectId);
  return { success: true };
}
