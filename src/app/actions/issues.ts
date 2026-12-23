"use server";

import { revalidatePath } from "next/cache";
import {
  IssuePriority,
  IssueStatus,
  NotificationPriority,
  NotificationType,
  Role,
} from "@prisma/client";
import { requireAuth, requireRole } from "@/lib/auth";
import { buildEmployeeCustomerAccessWhere } from "@/lib/customers";
import { generateNextTicketKey } from "@/lib/issues";
import {
  getActiveAdminIds,
  notifyUsers,
  resolveIssueNotificationRecipients,
} from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import {
  addIssueNoteSchema,
  createIssueSchema,
  issuePriorityEnum,
  issueStatusEnum,
  updateEmployeeIssueSchema,
  updateIssueNotificationRulesSchema,
  updateResolutionSchema,
} from "@/lib/validations/issue";

export interface IssueActionState {
  success?: boolean;
  issueId?: string;
  ticketKey?: string;
  error?: string;
  message?: string;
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
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message];
  }
  return fieldErrors;
}

function revalidateIssuePaths(issueId?: string) {
  revalidatePath("/admin", "layout");
  revalidatePath("/employee", "layout");
  revalidatePath("/admin");
  revalidatePath("/employee");
  revalidatePath("/admin/issues");
  revalidatePath("/employee/issues");
  revalidatePath("/admin/issues/[id]", "page");
  revalidatePath("/employee/issues/[id]", "page");
  revalidatePath("/admin/notifications");
  revalidatePath("/employee/notifications");
  if (issueId) {
    revalidatePath(`/admin/issues/${issueId}`);
    revalidatePath(`/employee/issues/${issueId}`);
  }
}

/**
 * Raises a ticket in the existing Issue Tracker, assigns a unique TCK-XXX ID,
 * routes it to the target department, notifies department members & admins,
 * and writes to Activity + IssueHistory.
 */
export async function createIssueAction(
  _prevState: IssueActionState,
  formData: FormData
): Promise<IssueActionState> {
  const user = await requireAuth();

  const parsed = createIssueSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description"),
    customerId: String(formData.get("customerId") ?? ""),
    branchId: String(formData.get("branchId") ?? ""),
    departmentId: formData.get("departmentId") ?? "",
    issueType: formData.get("issueType") ?? "FOLLOW_UP",
    priority: formData.get("priority") ?? "MEDIUM",
    projectId: formData.get("projectId") ?? "",
    taskId: formData.get("taskId") ?? "",
    assignedToId: user.role === Role.ADMIN ? formData.get("assignedToId") ?? "" : "",
    notes: formData.get("notes") ?? "",
  });

  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields before submitting.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const data = parsed.data;

  const targetCustomer = await prisma.customer.findFirst({
    where: {
      id: data.customerId,
      ...(user.role === Role.EMPLOYEE
        ? buildEmployeeCustomerAccessWhere(user.id)
        : {}),
    },
    select: { id: true, name: true, customerCode: true },
  });

  if (!targetCustomer) {
    return {
      error: "Selected customer is not valid or you are not authorized for this customer.",
      fieldErrors: { customerId: ["Please select an authorized customer."] },
    };
  }

  let verifiedBranchId: string | null = null;
  let verifiedBranchName: string | null = null;
  if (data.branchId) {
    const branch = await prisma.customerBranch.findFirst({
      where: { id: data.branchId, customerId: targetCustomer.id },
      select: { id: true, name: true, branchCode: true },
    });
    if (!branch) {
      return {
        error: "Selected branch does not belong to the chosen customer.",
        fieldErrors: { branchId: ["Please select a branch of the chosen customer."] },
      };
    }
    verifiedBranchId = branch.id;
    verifiedBranchName = `${branch.branchCode} · ${branch.name}`;
  }

  const targetDept = await prisma.department.findFirst({
    where: { id: data.departmentId, isActive: true },
    select: { id: true, name: true },
  });

  if (!targetDept) {
    return {
      error: "Selected department is not valid or active.",
      fieldErrors: { departmentId: ["Please select an active department."] },
    };
  }

  // Verify optional project authorization and customer scoping
  let verifiedProjectId: string | null = null;
  if (data.projectId) {
    const project = await prisma.project.findFirst({
      where: {
        id: data.projectId,
        customerId: targetCustomer.id,
        ...(user.role === Role.EMPLOYEE
          ? { members: { some: { userId: user.id } } }
          : {}),
      },
      select: { id: true, branchId: true, branch: { select: { name: true, branchCode: true } } },
    });
    if (!project) {
      return {
        error: "Selected project must belong to the chosen customer and be accessible to you.",
        fieldErrors: { projectId: ["Invalid project selection."] },
      };
    }
    verifiedProjectId = project.id;
    if (!verifiedBranchId && project.branchId && project.branch) {
      verifiedBranchId = project.branchId;
      verifiedBranchName = `${project.branch.branchCode} · ${project.branch.name}`;
    }
  }

  // Verify optional task authorization
  let verifiedTaskId: string | null = null;
  if (data.taskId) {
    const task = await prisma.task.findFirst({
      where: {
        id: data.taskId,
        ...(verifiedProjectId ? { projectId: verifiedProjectId } : {}),
        ...(user.role === Role.EMPLOYEE
          ? {
              OR: [
                { assigneeId: user.id },
                { project: { members: { some: { userId: user.id } } } },
              ],
            }
          : {}),
      },
      select: { id: true, projectId: true },
    });
    if (!task) {
      return {
        error: "Invalid or unauthorized task selection.",
        fieldErrors: { taskId: ["Invalid task selection."] },
      };
    }
    verifiedTaskId = task.id;
    if (!verifiedProjectId) {
      verifiedProjectId = task.projectId;
    }
  }

  // Verify optional admin assignee
  let verifiedAssignedToId: string | null = null;
  let assigneeLabel: string | null = null;
  if (user.role === Role.ADMIN && data.assignedToId) {
    const assignee = await prisma.user.findFirst({
      where: {
        id: data.assignedToId,
        role: Role.EMPLOYEE,
        isActive: true,
        deletedAt: null,
      },
      select: { id: true, name: true, email: true },
    });
    if (!assignee) {
      return {
        error: "Selected assignee is not an active employee.",
        fieldErrors: { assignedToId: ["Invalid employee assignee."] },
      };
    }
    verifiedAssignedToId = assignee.id;
    assigneeLabel = assignee.name ?? assignee.email;
  }

  const initialStatus = verifiedAssignedToId
    ? IssueStatus.ASSIGNED
    : IssueStatus.OPEN;

  let created: { id: string; ticketKey: string | null; title: string };
  try {
    created = await prisma.$transaction(async (tx) => {
      const ticketKey = await generateNextTicketKey(tx);

      const issue = await tx.issue.create({
        data: {
          ticketKey,
          title: data.title,
          description: data.description,
          issueType: data.issueType,
          priority: data.priority,
          status: initialStatus,
          notes: data.notes,
          customerId: targetCustomer.id,
          branchId: verifiedBranchId,
          departmentId: targetDept.id,
          projectId: verifiedProjectId,
          taskId: verifiedTaskId,
          reportedById: user.id,
          assignedToId: verifiedAssignedToId,
        },
        select: { id: true, ticketKey: true, title: true },
      });

      await tx.issueHistory.create({
        data: {
          issueId: issue.id,
          actorId: user.id,
          field: "created",
          action: assigneeLabel
            ? `raised ticket ${ticketKey} for ${targetCustomer.name} routed to ${targetDept.name} and assigned to ${assigneeLabel}`
            : `raised ticket ${ticketKey} for ${targetCustomer.name} routed to ${targetDept.name}`,
          oldValue: null,
          newValue: `${initialStatus} (${targetDept.name})`,
        },
      });

      await tx.activity.create({
        data: {
          category: "Ticket created",
          action: `raised ${ticketKey} ("${issue.title}") for ${targetCustomer.name}${verifiedBranchName ? ` (${verifiedBranchName})` : ""}`,
          actorId: user.id,
          customerId: targetCustomer.id,
          branchId: verifiedBranchId,
          projectId: verifiedProjectId,
          taskId: verifiedTaskId,
          issueId: issue.id,
        },
      });

      const notifPriority = toNotificationPriority(data.priority);
      const raisedByLabel = user.name ?? user.email;
      const branchLabel = verifiedBranchName ?? "Company-wide";
      const allRecipients = await resolveIssueNotificationRecipients({
        kind: "TICKET",
        departmentId: targetDept.id,
        projectId: verifiedProjectId,
        assignedToId: verifiedAssignedToId,
        db: tx,
      });

      const deptRecipientIds = allRecipients.filter(
        (id) => id !== verifiedAssignedToId
      );

      await notifyUsers({
        db: tx,
        recipientIds: deptRecipientIds,
        actorId: user.id,
        title: `New ${data.priority === "CRITICAL" ? "CRITICAL " : ""}Ticket ${ticketKey} (${targetCustomer.name})`,
        message: `Customer: ${targetCustomer.name} | Branch: ${branchLabel} | Priority: ${data.priority} | Raised by: ${raisedByLabel} — "${issue.title}" (${targetDept.name}).`,
        type: NotificationType.ISSUE_REPORTED,
        priority: notifPriority,
        projectId: verifiedProjectId,
        taskId: verifiedTaskId,
        issueId: issue.id,
        dedupePrefix: `ticket-created:${issue.id}`,
      });

      if (verifiedAssignedToId) {
        await notifyUsers({
          db: tx,
          recipientIds: [verifiedAssignedToId],
          actorId: user.id,
          title: `Ticket Assigned: ${ticketKey} (${targetCustomer.name})`,
          message: `Customer: ${targetCustomer.name} | Branch: ${branchLabel} | Priority: ${data.priority} | Raised by: ${raisedByLabel} — Assigned "${issue.title}" (${targetDept.name}).`,
          type: NotificationType.ISSUE_ASSIGNED,
          priority: notifPriority,
          projectId: verifiedProjectId,
          taskId: verifiedTaskId,
          issueId: issue.id,
          dedupePrefix: `ticket-init-assign:${issue.id}`,
        });
      }

      return issue;
    });
  } catch (error) {
    console.error("Create ticket error:", error);
    return {
      error: "Unable to submit ticket right now. Please try again.",
    };
  }

  revalidateIssuePaths(created.id);
  return {
    success: true,
    issueId: created.id,
    ticketKey: created.ticketKey ?? undefined,
    message: `Ticket ${created.ticketKey ?? ""} submitted to ${targetDept.name}.`,
  };
}

/**
 * Allows the reporting employee or admin to update permitted details (title, description, notes).
 */
export async function updateIssueDetailsAction(
  _prevState: IssueActionState,
  formData: FormData
): Promise<IssueActionState> {
  const user = await requireAuth();

  const parsed = updateEmployeeIssueSchema.safeParse({
    issueId: formData.get("issueId"),
    title: formData.get("title"),
    description: formData.get("description"),
    notes: formData.get("notes") ?? "",
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid ticket update.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const existing = await prisma.issue.findUnique({
    where: { id: parsed.data.issueId },
    select: {
      id: true,
      ticketKey: true,
      reportedById: true,
      projectId: true,
      taskId: true,
      title: true,
    },
  });

  if (!existing) {
    return { error: "Ticket not found." };
  }

  if (user.role !== Role.ADMIN && existing.reportedById !== user.id) {
    return { error: "You can only edit tickets that you submitted." };
  }

  await prisma.$transaction(async (tx) => {
    await tx.issue.update({
      where: { id: existing.id },
      data: {
        title: parsed.data.title,
        description: parsed.data.description,
        notes: parsed.data.notes,
      },
    });

    await tx.issueHistory.create({
      data: {
        issueId: existing.id,
        actorId: user.id,
        field: "details",
        action: "updated ticket details",
        oldValue: existing.title,
        newValue: parsed.data.title,
      },
    });

    await tx.activity.create({
      data: {
        category: "Ticket updated",
        action: `updated details on ticket ${existing.ticketKey ?? existing.id}`,
        actorId: user.id,
        projectId: existing.projectId,
        taskId: existing.taskId,
      },
    });
  });

  revalidateIssuePaths(existing.id);
  return { success: true, message: "Ticket details saved." };
}

/**
 * Reassigns a ticket to another department (ADMIN only).
 */
export async function reassignIssueDepartmentAction(
  issueId: string,
  nextDepartmentId: string
): Promise<{ success: boolean; error?: string }> {
  const admin = await requireRole(Role.ADMIN);

  if (!nextDepartmentId.trim()) {
    return { success: false, error: "Department selection is required." };
  }

  const [issue, targetDept] = await Promise.all([
    prisma.issue.findUnique({
      where: { id: issueId },
      select: {
        id: true,
        ticketKey: true,
        title: true,
        priority: true,
        departmentId: true,
        department: { select: { name: true } },
        assignedToId: true,
        assignedTo: { select: { departmentId: true } },
        reportedById: true,
        projectId: true,
        taskId: true,
      },
    }),
    prisma.department.findFirst({
      where: { id: nextDepartmentId, isActive: true },
      select: { id: true, name: true },
    }),
  ]);

  if (!issue) return { success: false, error: "Ticket not found." };
  if (!targetDept) return { success: false, error: "Selected department not found." };
  if (issue.departmentId === targetDept.id) return { success: true };

  const shouldClearAssignee =
    issue.assignedToId && issue.assignedTo?.departmentId !== targetDept.id;

  await prisma.$transaction(async (tx) => {
    await tx.issue.update({
      where: { id: issueId },
      data: {
        departmentId: targetDept.id,
        ...(shouldClearAssignee
          ? { assignedToId: null, status: IssueStatus.OPEN }
          : {}),
      },
    });

    await tx.issueHistory.create({
      data: {
        issueId,
        actorId: admin.id,
        field: "department",
        action: `reassigned department to ${targetDept.name}`,
        oldValue: issue.department?.name ?? "Unassigned",
        newValue: targetDept.name,
      },
    });

    await tx.activity.create({
      data: {
        category: "Ticket routed",
        action: `reassigned ${issue.ticketKey ?? issue.title} to department ${targetDept.name}`,
        actorId: admin.id,
        projectId: issue.projectId,
        taskId: issue.taskId,
      },
    });

    const newDeptMembers = await tx.user.findMany({
      where: {
        role: Role.EMPLOYEE,
        isActive: true,
        deletedAt: null,
        departmentId: targetDept.id,
      },
      select: { id: true },
    });

    const recipients = Array.from(
      new Set([issue.reportedById, ...newDeptMembers.map((m) => m.id)])
    );

    await notifyUsers({
      db: tx,
      recipientIds: recipients,
      actorId: admin.id,
      title: `Ticket Routed to ${targetDept.name}: ${issue.ticketKey ?? issue.title}`,
      message: `${admin.name ?? admin.email} reassigned "${issue.title}" to ${targetDept.name}.`,
      type: NotificationType.ISSUE_UPDATED,
      priority: toNotificationPriority(issue.priority),
      projectId: issue.projectId,
      taskId: issue.taskId,
      issueId: issue.id,
    });
  });

  revalidateIssuePaths(issueId);
  return { success: true };
}

/**
 * Assigns or reassigns a ticket to an employee.
 * ADMIN can assign any active employee; department members can assign within their own department.
 */
export async function assignIssueAction(
  issueId: string,
  assignedToId: string | null
): Promise<{ success: boolean; error?: string }> {
  const user = await requireAuth();

  const issue = await prisma.issue.findUnique({
    where: { id: issueId },
    select: {
      id: true,
      ticketKey: true,
      title: true,
      priority: true,
      status: true,
      departmentId: true,
      projectId: true,
      taskId: true,
      reportedById: true,
      assignedToId: true,
      assignedTo: { select: { name: true, email: true } },
    },
  });

  if (!issue) return { success: false, error: "Ticket not found." };

  const isDepartmentMember = Boolean(
    user.role === Role.EMPLOYEE &&
      user.departmentId &&
      issue.departmentId &&
      user.departmentId === issue.departmentId
  );

  if (user.role !== Role.ADMIN && !isDepartmentMember) {
    return {
      success: false,
      error: "Only administrators or members of the assigned department can assign this ticket.",
    };
  }

  const normalizedAssignee = assignedToId?.trim() || null;
  let nextAssigneeName = "Unassigned";

  if (normalizedAssignee) {
    const emp = await prisma.user.findFirst({
      where: {
        id: normalizedAssignee,
        role: Role.EMPLOYEE,
        isActive: true,
        deletedAt: null,
        ...(user.role !== Role.ADMIN && issue.departmentId
          ? { departmentId: issue.departmentId }
          : {}),
      },
      select: { id: true, name: true, email: true },
    });
    if (!emp) {
      return {
        success: false,
        error:
          user.role === Role.ADMIN
            ? "Selected employee is not active."
            : "You can only assign this ticket to an active member of your department.",
      };
    }
    nextAssigneeName = emp.name ?? emp.email;
  }

  if (issue.assignedToId === normalizedAssignee) {
    return { success: true };
  }

  const oldName = issue.assignedTo
    ? issue.assignedTo.name ?? issue.assignedTo.email
    : "Unassigned";
  const nextStatus =
    normalizedAssignee && issue.status === IssueStatus.OPEN
      ? IssueStatus.ASSIGNED
      : issue.status;

  await prisma.$transaction(async (tx) => {
    await tx.issue.update({
      where: { id: issueId },
      data: {
        assignedToId: normalizedAssignee,
        status: nextStatus,
      },
    });

    await tx.issueHistory.create({
      data: {
        issueId,
        actorId: user.id,
        field: "assignee",
        action: "updated assignee",
        oldValue: oldName,
        newValue: nextAssigneeName,
      },
    });

    await tx.activity.create({
      data: {
        category: "Ticket assigned",
        action: `assigned ${issue.ticketKey ?? issue.title} to ${nextAssigneeName}`,
        actorId: user.id,
        projectId: issue.projectId,
        taskId: issue.taskId,
      },
    });

    const notifPriority = toNotificationPriority(issue.priority);
    const keyLabel = issue.ticketKey ?? issue.title;

    if (normalizedAssignee) {
      await notifyUsers({
        db: tx,
        recipientIds: [normalizedAssignee],
        actorId: user.id,
        title: `Ticket Assigned: ${keyLabel}`,
        message: `${user.name ?? user.email} assigned ticket "${issue.title}" to you.`,
        type: NotificationType.ISSUE_ASSIGNED,
        priority: notifPriority,
        projectId: issue.projectId,
        taskId: issue.taskId,
        issueId: issue.id,
      });
    }

    if (
      issue.reportedById !== user.id &&
      issue.reportedById !== normalizedAssignee
    ) {
      await notifyUsers({
        db: tx,
        recipientIds: [issue.reportedById],
        actorId: user.id,
        title: `Ticket Updated: ${keyLabel}`,
        message: `Ticket "${issue.title}" was assigned to ${nextAssigneeName}.`,
        type: NotificationType.ISSUE_UPDATED,
        priority: notifPriority,
        projectId: issue.projectId,
        taskId: issue.taskId,
        issueId: issue.id,
      });
    }
  });

  revalidateIssuePaths(issueId);
  return { success: true };
}

/**
 * Updates ticket status across OPEN, ASSIGNED, IN_PROGRESS, WAITING_FOR_EMPLOYEE,
 * RESOLVED, and CLOSED, optionally saving resolution details.
 */
export async function changeIssueStatusAction(
  issueId: string,
  nextStatus: IssueStatus,
  resolutionDetailsInput?: string
): Promise<{ success: boolean; error?: string }> {
  const user = await requireAuth();

  const parsed = issueStatusEnum.safeParse(nextStatus);
  if (!parsed.success) {
    return { success: false, error: "Invalid ticket status." };
  }

  const issue = await prisma.issue.findUnique({
    where: { id: issueId },
    select: {
      id: true,
      ticketKey: true,
      title: true,
      priority: true,
      status: true,
      departmentId: true,
      projectId: true,
      taskId: true,
      reportedById: true,
      assignedToId: true,
    },
  });

  if (!issue) return { success: false, error: "Ticket not found." };

  const isDepartmentMember = Boolean(
    user.role === Role.EMPLOYEE &&
      user.departmentId &&
      issue.departmentId &&
      user.departmentId === issue.departmentId
  );
  const isAssignee = issue.assignedToId === user.id;
  const isReporter = issue.reportedById === user.id;

  const canHandleDepartmentWorkflow =
    user.role === Role.ADMIN || isDepartmentMember || isAssignee;

  const canReporterConfirmOrReopen =
    isReporter &&
    issue.status === IssueStatus.RESOLVED &&
    (parsed.data === IssueStatus.CLOSED || parsed.data === IssueStatus.OPEN);

  if (!canHandleDepartmentWorkflow && !canReporterConfirmOrReopen) {
    return {
      success: false,
      error: "You are not authorized to perform this status transition.",
    };
  }

  const trimmedResolution = resolutionDetailsInput?.trim();
  if (
    issue.status === parsed.data &&
    !(trimmedResolution && trimmedResolution.length > 0)
  ) {
    return { success: true };
  }

  const now = new Date();
  const isReopening =
    (issue.status === IssueStatus.RESOLVED ||
      issue.status === IssueStatus.CLOSED) &&
    parsed.data !== IssueStatus.RESOLVED &&
    parsed.data !== IssueStatus.CLOSED;

  await prisma.$transaction(async (tx) => {
    await tx.issue.update({
      where: { id: issueId },
      data: {
        status: parsed.data,
        ...(trimmedResolution ? { resolutionDetails: trimmedResolution } : {}),
        ...(parsed.data === IssueStatus.RESOLVED ? { resolvedAt: now } : {}),
        ...(parsed.data === IssueStatus.CLOSED ? { closedAt: now } : {}),
        ...(isReopening ? { resolvedAt: null, closedAt: null } : {}),
      },
    });

    await tx.issueHistory.create({
      data: {
        issueId,
        actorId: user.id,
        field: "status",
        action: isReopening
          ? "reopened ticket"
          : parsed.data === IssueStatus.RESOLVED
            ? "resolved ticket"
            : parsed.data === IssueStatus.CLOSED
              ? "closed ticket"
              : "changed ticket status",
        oldValue: issue.status,
        newValue: parsed.data,
      },
    });

    if (trimmedResolution) {
      await tx.issueHistory.create({
        data: {
          issueId,
          actorId: user.id,
          field: "resolution",
          action: "recorded resolution details",
          oldValue: null,
          newValue: trimmedResolution.slice(0, 120),
        },
      });
    }

    await tx.activity.create({
      data: {
        category: "Ticket status updated",
        action: isReopening
          ? `reopened ${issue.ticketKey ?? issue.title}`
          : `changed ${issue.ticketKey ?? issue.title} status to ${parsed.data.replaceAll("_", " ")}`,
        actorId: user.id,
        projectId: issue.projectId,
        taskId: issue.taskId,
      },
    });

    const isResolvedOrClosed =
      parsed.data === IssueStatus.RESOLVED ||
      parsed.data === IssueStatus.CLOSED;
    const isWaitingOnEmployee =
      parsed.data === IssueStatus.WAITING_FOR_EMPLOYEE;

    const recipients = new Set<string>([issue.reportedById]);
    if (issue.assignedToId) recipients.add(issue.assignedToId);
    for (const aId of await getActiveAdminIds(tx)) {
      recipients.add(aId);
    }

    const keyLabel = issue.ticketKey ?? issue.title;
    const title = isResolvedOrClosed
      ? `Ticket ${parsed.data === IssueStatus.RESOLVED ? "Resolved" : "Closed"}: ${keyLabel}`
      : isWaitingOnEmployee
        ? `Information Requested: ${keyLabel}`
        : isReopening
          ? `Ticket Reopened: ${keyLabel}`
          : `Ticket Status Updated: ${keyLabel}`;

    await notifyUsers({
      db: tx,
      recipientIds: Array.from(recipients),
      actorId: user.id,
      title,
      message: `${user.name ?? user.email} updated "${issue.title}" status from ${issue.status.replaceAll("_", " ")} to ${parsed.data.replaceAll("_", " ")}.`,
      type: isResolvedOrClosed
        ? NotificationType.ISSUE_RESOLVED
        : NotificationType.ISSUE_UPDATED,
      priority: toNotificationPriority(issue.priority),
      projectId: issue.projectId,
      taskId: issue.taskId,
      issueId: issue.id,
    });
  });

  revalidateIssuePaths(issueId);
  return { success: true };
}

/**
 * Records or updates resolution details on a ticket (Admin or department handler).
 */
export async function updateIssueResolutionAction(
  _prevState: IssueActionState,
  formData: FormData
): Promise<IssueActionState> {
  const user = await requireAuth();

  const parsed = updateResolutionSchema.safeParse({
    issueId: formData.get("issueId"),
    resolutionDetails: formData.get("resolutionDetails"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid resolution details.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const issue = await prisma.issue.findUnique({
    where: { id: parsed.data.issueId },
    select: {
      id: true,
      ticketKey: true,
      title: true,
      departmentId: true,
      assignedToId: true,
      reportedById: true,
      projectId: true,
      taskId: true,
      priority: true,
    },
  });

  if (!issue) return { error: "Ticket not found." };

  const isDepartmentMember = Boolean(
    user.role === Role.EMPLOYEE &&
      user.departmentId &&
      issue.departmentId &&
      user.departmentId === issue.departmentId
  );

  if (
    user.role !== Role.ADMIN &&
    !isDepartmentMember &&
    issue.assignedToId !== user.id
  ) {
    return {
      error: "Only authorized department members or administrators can record resolution details.",
    };
  }

  await prisma.$transaction(async (tx) => {
    await tx.issue.update({
      where: { id: issue.id },
      data: { resolutionDetails: parsed.data.resolutionDetails },
    });

    await tx.issueHistory.create({
      data: {
        issueId: issue.id,
        actorId: user.id,
        field: "resolution",
        action: "updated resolution details",
        oldValue: null,
        newValue: parsed.data.resolutionDetails.slice(0, 120),
      },
    });

    await tx.activity.create({
      data: {
        category: "Ticket resolution",
        action: `recorded resolution details for ${issue.ticketKey ?? issue.title}`,
        actorId: user.id,
        projectId: issue.projectId,
        taskId: issue.taskId,
      },
    });
  });

  revalidateIssuePaths(issue.id);
  return { success: true, message: "Resolution details saved." };
}

/**
 * Updates ticket priority (ADMIN only).
 */
export async function changeIssuePriorityAction(
  issueId: string,
  nextPriority: IssuePriority
): Promise<{ success: boolean; error?: string }> {
  const admin = await requireRole(Role.ADMIN);

  const parsed = issuePriorityEnum.safeParse(nextPriority);
  if (!parsed.success) {
    return { success: false, error: "Invalid ticket priority." };
  }

  const issue = await prisma.issue.findUnique({
    where: { id: issueId },
    select: {
      id: true,
      ticketKey: true,
      title: true,
      priority: true,
      projectId: true,
      taskId: true,
      reportedById: true,
      assignedToId: true,
    },
  });

  if (!issue) return { success: false, error: "Ticket not found." };
  if (issue.priority === parsed.data) return { success: true };

  await prisma.$transaction(async (tx) => {
    await tx.issue.update({
      where: { id: issueId },
      data: { priority: parsed.data },
    });

    await tx.issueHistory.create({
      data: {
        issueId,
        actorId: admin.id,
        field: "priority",
        action: "changed ticket priority",
        oldValue: issue.priority,
        newValue: parsed.data,
      },
    });

    await tx.activity.create({
      data: {
        category: "Ticket priority updated",
        action: `changed ${issue.ticketKey ?? issue.title} priority to ${parsed.data}`,
        actorId: admin.id,
        projectId: issue.projectId,
        taskId: issue.taskId,
      },
    });

    const recipients = [issue.reportedById];
    if (issue.assignedToId) recipients.push(issue.assignedToId);

    await notifyUsers({
      db: tx,
      recipientIds: recipients,
      actorId: admin.id,
      title: `Ticket Priority Updated: ${issue.ticketKey ?? issue.title}`,
      message: `Priority for "${issue.title}" changed from ${issue.priority} to ${parsed.data}.`,
      type: NotificationType.ISSUE_UPDATED,
      priority: toNotificationPriority(parsed.data),
      projectId: issue.projectId,
      taskId: issue.taskId,
      issueId: issue.id,
    });
  });

  revalidateIssuePaths(issueId);
  return { success: true };
}

/**
 * Adds a permanent, immutable comment to a ticket and notifies relevant stakeholders.
 */
export async function addIssueNoteAction(
  _prevState: IssueActionState,
  formData: FormData
): Promise<IssueActionState> {
  const user = await requireAuth();

  const parsed = addIssueNoteSchema.safeParse({
    issueId: formData.get("issueId"),
    content: formData.get("content"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid comment.",
    };
  }

  const issue = await prisma.issue.findFirst({
    where: {
      id: parsed.data.issueId,
      ...(user.role === Role.EMPLOYEE
        ? {
            OR: [
              { reportedById: user.id },
              { assignedToId: user.id },
              ...(user.departmentId ? [{ departmentId: user.departmentId }] : []),
            ],
          }
        : {}),
    },
    select: {
      id: true,
      ticketKey: true,
      title: true,
      priority: true,
      departmentId: true,
      projectId: true,
      taskId: true,
      reportedById: true,
      assignedToId: true,
    },
  });

  if (!issue) {
    return { error: "Ticket not found or unauthorized." };
  }

  await prisma.$transaction(async (tx) => {
    await tx.issueNote.create({
      data: {
        issueId: issue.id,
        authorId: user.id,
        content: parsed.data.content,
      },
    });

    await tx.issueHistory.create({
      data: {
        issueId: issue.id,
        actorId: user.id,
        field: "comment",
        action: "added a comment",
        oldValue: null,
        newValue: parsed.data.content.slice(0, 100),
      },
    });

    await tx.activity.create({
      data: {
        category: "Ticket comment",
        action: `commented on ticket ${issue.ticketKey ?? issue.title}`,
        actorId: user.id,
        projectId: issue.projectId,
        taskId: issue.taskId,
      },
    });

    const recipients = new Set<string>([issue.reportedById]);
    if (issue.assignedToId) recipients.add(issue.assignedToId);
    for (const aId of await getActiveAdminIds(tx)) {
      recipients.add(aId);
    }

    if (issue.departmentId && !issue.assignedToId) {
      const deptMembers = await tx.user.findMany({
        where: {
          role: Role.EMPLOYEE,
          isActive: true,
          deletedAt: null,
          departmentId: issue.departmentId,
        },
        select: { id: true },
      });
      for (const m of deptMembers) recipients.add(m.id);
    }

    await notifyUsers({
      db: tx,
      recipientIds: Array.from(recipients),
      actorId: user.id,
      title: `New comment on ${issue.ticketKey ?? issue.title}`,
      message: `${user.name ?? user.email}: ${parsed.data.content.slice(0, 140)}${parsed.data.content.length > 140 ? "..." : ""}`,
      type: NotificationType.ISSUE_UPDATED,
      priority: toNotificationPriority(issue.priority),
      projectId: issue.projectId,
      taskId: issue.taskId,
      issueId: issue.id,
    });
  });

  revalidateIssuePaths(issue.id);
  return { success: true, message: "Comment posted." };
}

/**
 * Updates workspace-level Ticket & Bug notification recipient rules (ADMIN only).
 */
export async function updateIssueNotificationRulesAction(input: {
  ticketNotifyAdmins: boolean;
  ticketNotifyDepartment: boolean;
  ticketNotifyProjectMembers: boolean;
  bugNotifyAdmins: boolean;
  bugNotifyProjectMembers: boolean;
  bugNotifyDepartment: boolean;
}): Promise<{ success: boolean; error?: string }> {
  const admin = await requireRole(Role.ADMIN);

  const parsed = updateIssueNotificationRulesSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Invalid notification rule settings." };
  }

  await prisma.workspaceSettings.upsert({
    where: { id: "default" },
    create: {
      id: "default",
      ...parsed.data,
      updatedById: admin.id,
    },
    update: {
      ...parsed.data,
      updatedById: admin.id,
    },
  });

  revalidatePath("/admin/settings");
  return { success: true };
}
