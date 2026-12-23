"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { CustomerStatus, NotificationType, ProjectStatus, Role } from "@prisma/client";
import { requireAuth, requireRole } from "@/lib/auth";
import { getActiveAdminIds, notifyUsers } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import {
  addProjectCommentSchema,
  createProjectSchema,
  projectStatusEnum,
  updateProjectDeadlineSchema,
  updateProjectProgressSchema,
  updateProjectSchema,
} from "@/lib/validations/project";

export interface ProjectFormState {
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

async function verifyValidEmployeeIds(memberIds: string[]): Promise<string[]> {
  if (memberIds.length === 0) return [];
  const validEmployees = await prisma.user.findMany({
    where: {
      id: { in: memberIds },
      role: Role.EMPLOYEE,
      isActive: true,
      deletedAt: null,
    },
    select: { id: true },
  });
  return validEmployees.map((u) => u.id);
}

function buildProjectAssignedMessage(params: {
  projectName: string;
  projectDescription: string | null | undefined;
  adminName: string;
  assignedAt: Date;
}): string {
  const timestamp = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(params.assignedAt);

  const trimmedDesc = params.projectDescription?.trim();
  const descPart = trimmedDesc
    ? ` Description: ${trimmedDesc.slice(0, 160)}${trimmedDesc.length > 160 ? "..." : ""}`
    : "";

  return `You have been added to the project "${params.projectName}" by ${params.adminName} on ${timestamp}.${descPart}`;
}

function revalidateProjectPaths(projectId?: string, customerIds?: Array<string | null | undefined>) {
  revalidatePath("/admin", "layout");
  revalidatePath("/employee", "layout");
  revalidatePath("/admin");
  revalidatePath("/admin/projects");
  revalidatePath("/admin/customers");
  revalidatePath("/admin/history");
  revalidatePath("/employee/customers");
  revalidatePath("/employee/projects");
  revalidatePath("/employee/history");
  revalidatePath("/admin/employees");
  revalidatePath("/admin/notifications");
  revalidatePath("/employee/notifications");
  if (projectId) {
    revalidatePath(`/admin/projects/${projectId}`);
    revalidatePath(`/admin/projects/${projectId}/edit`);
    revalidatePath(`/employee/projects/${projectId}`);
  }
  for (const cid of customerIds ?? []) {
    if (cid) {
      revalidatePath(`/admin/customers/${cid}`);
      revalidatePath(`/employee/customers/${cid}`);
    }
  }
}

/**
 * Creates a new project, assigns initial EMPLOYEE members, and logs an Activity entry.
 */
export async function createProjectAction(
  _prevState: ProjectFormState,
  formData: FormData
): Promise<ProjectFormState> {
  const admin = await requireRole(Role.ADMIN);

  const rawMemberIds = formData
    .getAll("memberIds")
    .map((v) => String(v))
    .filter(Boolean);

  const parsed = createProjectSchema.safeParse({
    name: formData.get("name"),
    customerId: String(formData.get("customerId") ?? ""),
    branchId: String(formData.get("branchId") ?? ""),
    description: formData.get("description") ?? "",
    startDate: String(formData.get("startDate") ?? ""),
    deadline: String(formData.get("deadline") ?? ""),
    status: formData.get("status") ?? "PLANNING",
    progress: formData.get("progress") ?? 0,
    memberIds: rawMemberIds,
  });

  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields and try again.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const {
    name,
    customerId,
    branchId,
    description,
    startDate,
    deadline,
    status,
    progress,
    memberIds,
  } = parsed.data;

  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
    select: { id: true, name: true, customerCode: true, status: true },
  });

  if (!customer || customer.status !== CustomerStatus.ACTIVE) {
    return {
      error: "Please select an active registered customer for this project.",
      fieldErrors: {
        customerId: ["Select an active customer before creating the project."],
      },
    };
  }

  let verifiedBranchId: string | null = null;
  if (branchId) {
    const branch = await prisma.customerBranch.findFirst({
      where: {
        id: branchId,
        customerId: customer.id,
        status: CustomerStatus.ACTIVE,
      },
      select: { id: true },
    });
    if (!branch) {
      return {
        error: "Selected branch must be active and belong to the chosen customer.",
        fieldErrors: {
          branchId: ["Select an active branch belonging to the chosen customer."],
        },
      };
    }
    verifiedBranchId = branch.id;
  }

  const validMemberIds = await verifyValidEmployeeIds(memberIds);

  let createdId: string;
  try {
    const project = await prisma.$transaction(async (tx) => {
      const created = await tx.project.create({
        data: {
          name,
          customerId: customer.id,
          branchId: verifiedBranchId,
          description,
          startDate,
          deadline,
          status,
          progress,
          archivedAt: status === ProjectStatus.ARCHIVED ? new Date() : null,
          createdById: admin.id,
          members:
            validMemberIds.length > 0
              ? {
                  create: validMemberIds.map((userId) => ({ userId })),
                }
              : undefined,
        },
        select: { id: true, name: true, description: true },
      });

      await tx.activity.create({
        data: {
          category: "Project created",
          action: `created project "${created.name}" for ${customer.name} (${customer.customerCode})`,
          actorId: admin.id,
          customerId: customer.id,
          branchId: verifiedBranchId,
          projectId: created.id,
        },
      });

      if (validMemberIds.length > 0) {
        await notifyUsers({
          db: tx,
          recipientIds: validMemberIds,
          actorId: admin.id,
          title: "New Project Assigned",
          message: buildProjectAssignedMessage({
            projectName: created.name,
            projectDescription: created.description,
            adminName: admin.name ?? admin.email,
            assignedAt: new Date(),
          }),
          type: NotificationType.PROJECT_ASSIGNED,
          projectId: created.id,
        });
      }

      return created;
    });

    createdId = project.id;
  } catch (error) {
    console.error("Create project error:", error);
    return {
      error: "Unable to create project right now. Please try again.",
    };
  }

  revalidateProjectPaths(createdId, [customer.id]);
  redirect(`/admin/projects/${createdId}`);
}

/**
 * Updates project metadata, dates, status, and membership list.
 */
export async function updateProjectAction(
  _prevState: ProjectFormState,
  formData: FormData
): Promise<ProjectFormState> {
  const admin = await requireRole(Role.ADMIN);

  const rawMemberIds = formData
    .getAll("memberIds")
    .map((v) => String(v))
    .filter(Boolean);

  const parsed = updateProjectSchema.safeParse({
    projectId: formData.get("projectId"),
    name: formData.get("name"),
    customerId: String(formData.get("customerId") ?? ""),
    branchId: String(formData.get("branchId") ?? ""),
    description: formData.get("description") ?? "",
    startDate: String(formData.get("startDate") ?? ""),
    deadline: String(formData.get("deadline") ?? ""),
    status: formData.get("status") ?? "PLANNING",
    progress: formData.get("progress") ?? 0,
    memberIds: rawMemberIds,
  });

  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields and try again.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const {
    projectId,
    name,
    customerId,
    branchId,
    description,
    startDate,
    deadline,
    status,
    progress,
    memberIds,
  } = parsed.data;

  const existing = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      id: true,
      customerId: true,
      status: true,
      archivedAt: true,
      members: { select: { userId: true } },
    },
  });

  if (!existing) {
    return { error: "Project not found." };
  }

  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
    select: { id: true, status: true },
  });

  if (
    !customer ||
    (customer.status !== CustomerStatus.ACTIVE &&
      customer.id !== existing.customerId)
  ) {
    return {
      error: "Please select a valid active customer.",
      fieldErrors: {
        customerId: ["Selected customer is invalid or inactive."],
      },
    };
  }

  let verifiedBranchId: string | null = null;
  if (branchId) {
    const branch = await prisma.customerBranch.findFirst({
      where: {
        id: branchId,
        customerId: customer.id,
        status: CustomerStatus.ACTIVE,
      },
      select: { id: true },
    });
    if (!branch) {
      return {
        error: "Selected branch must be active and belong to the chosen customer.",
        fieldErrors: {
          branchId: ["Select an active branch belonging to the chosen customer."],
        },
      };
    }
    verifiedBranchId = branch.id;
  }

  const existingMemberIds = new Set(existing.members.map((m) => m.userId));
  const validMemberIds = await verifyValidEmployeeIds(memberIds);
  const newlyAddedMemberIds = validMemberIds.filter(
    (id) => !existingMemberIds.has(id)
  );

  try {
    await prisma.$transaction(async (tx) => {
      await tx.project.update({
        where: { id: projectId },
        data: {
          name,
          customerId: customer.id,
          branchId: verifiedBranchId,
          description,
          startDate,
          deadline,
          status,
          progress,
          archivedAt:
            status === ProjectStatus.ARCHIVED
              ? existing.archivedAt ?? new Date()
              : null,
        },
      });

      await tx.projectMember.deleteMany({
        where: {
          projectId,
          userId: { notIn: validMemberIds },
        },
      });

      for (const userId of validMemberIds) {
        await tx.projectMember.upsert({
          where: { projectId_userId: { projectId, userId } },
          update: {},
          create: { projectId, userId },
        });
      }

      await tx.activity.create({
        data: {
          category: "Project updated",
          action: `updated details for "${name}"`,
          actorId: admin.id,
          projectId,
        },
      });

      if (newlyAddedMemberIds.length > 0) {
        await notifyUsers({
          db: tx,
          recipientIds: newlyAddedMemberIds,
          actorId: admin.id,
          title: "New Project Assigned",
          message: buildProjectAssignedMessage({
            projectName: name,
            projectDescription: description,
            adminName: admin.name ?? admin.email,
            assignedAt: new Date(),
          }),
          type: NotificationType.PROJECT_ASSIGNED,
          projectId,
        });
      }
    });
  } catch (error) {
    console.error("Update project error:", error);
    return { error: "Unable to update project right now. Please try again." };
  }

  revalidateProjectPaths(projectId, [existing.customerId, customer.id]);

  return {
    success: true,
    message: "Project updated successfully.",
  };
}

/**
 * Assigns an active EMPLOYEE to a project.
 */
export async function addProjectMemberAction(
  projectId: string,
  userId: string
): Promise<{ success: boolean; error?: string }> {
  const admin = await requireRole(Role.ADMIN);

  const [project, employee] = await Promise.all([
    prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, name: true, description: true },
    }),
    prisma.user.findFirst({
      where: { id: userId, role: Role.EMPLOYEE, isActive: true, deletedAt: null },
      select: { id: true, name: true, email: true },
    }),
  ]);

  if (!project) return { success: false, error: "Project not found." };
  if (!employee) return { success: false, error: "Employee not found." };

  const existingMembership = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId } },
    select: { id: true },
  });

  await prisma.$transaction(async (tx) => {
    await tx.projectMember.upsert({
      where: { projectId_userId: { projectId, userId } },
      update: {},
      create: { projectId, userId },
    });

    await tx.activity.create({
      data: {
        category: "Employee added",
        action: `assigned ${employee.name ?? employee.email} to "${project.name}"`,
        actorId: admin.id,
        projectId,
      },
    });

    if (!existingMembership) {
      await notifyUsers({
        db: tx,
        recipientIds: [userId],
        actorId: admin.id,
        title: "New Project Assigned",
        message: buildProjectAssignedMessage({
          projectName: project.name,
          projectDescription: project.description,
          adminName: admin.name ?? admin.email,
          assignedAt: new Date(),
        }),
        type: NotificationType.PROJECT_ASSIGNED,
        projectId,
      });
    }
  });

  revalidateProjectPaths(projectId);
  return { success: true };
}

/**
 * Removes an employee from project membership without deleting project/task history.
 */
export async function removeProjectMemberAction(
  projectId: string,
  userId: string
): Promise<{ success: boolean; error?: string }> {
  const admin = await requireRole(Role.ADMIN);

  const [project, employee] = await Promise.all([
    prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, name: true },
    }),
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true },
    }),
  ]);

  if (!project) return { success: false, error: "Project not found." };

  await prisma.$transaction(async (tx) => {
    await tx.projectMember.deleteMany({
      where: { projectId, userId },
    });

    await tx.activity.create({
      data: {
        category: "Task status updated",
        action: `removed ${employee?.name ?? employee?.email ?? "member"} from "${project.name}"`,
        actorId: admin.id,
        projectId,
      },
    });
  });

  revalidateProjectPaths(projectId);
  return { success: true };
}

/**
 * Updates a project's lifecycle status (PLANNING, ACTIVE, ON_HOLD, COMPLETED, ARCHIVED).
 */
export async function changeProjectStatusAction(
  projectId: string,
  nextStatus: ProjectStatus
): Promise<{ success: boolean; error?: string }> {
  const admin = await requireRole(Role.ADMIN);

  const parsedStatus = projectStatusEnum.safeParse(nextStatus);
  if (!parsedStatus.success) {
    return { success: false, error: "Invalid project status." };
  }

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, name: true, archivedAt: true },
  });

  if (!project) {
    return { success: false, error: "Project not found." };
  }

  await prisma.$transaction(async (tx) => {
    await tx.project.update({
      where: { id: projectId },
      data: {
        status: parsedStatus.data,
        archivedAt:
          parsedStatus.data === ProjectStatus.ARCHIVED
            ? project.archivedAt ?? new Date()
            : null,
      },
    });

    await tx.activity.create({
      data: {
        category:
          parsedStatus.data === ProjectStatus.ARCHIVED
            ? "Project archived"
            : "Project status updated",
        action: `changed status of "${project.name}" to ${parsedStatus.data}`,
        actorId: admin.id,
        projectId,
      },
    });
  });

  revalidateProjectPaths(projectId);
  return { success: true };
}

/**
 * Updates a project's deadline with startDate validation.
 */
export async function updateProjectDeadlineAction(
  projectId: string,
  deadlineRaw: string
): Promise<{ success: boolean; error?: string }> {
  const admin = await requireRole(Role.ADMIN);

  const parsed = updateProjectDeadlineSchema.safeParse({
    projectId,
    deadline: deadlineRaw,
  });

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid deadline.",
    };
  }

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, name: true, startDate: true },
  });

  if (!project) {
    return { success: false, error: "Project not found." };
  }

  const nextDeadline = parsed.data.deadline;
  if (
    nextDeadline &&
    project.startDate &&
    nextDeadline.getTime() < project.startDate.getTime()
  ) {
    return {
      success: false,
      error: "Deadline cannot be earlier than the project start date.",
    };
  }

  await prisma.$transaction(async (tx) => {
    await tx.project.update({
      where: { id: projectId },
      data: { deadline: nextDeadline },
    });

    await tx.activity.create({
      data: {
        category: "Project updated",
        action: nextDeadline
          ? `updated deadline for "${project.name}"`
          : `cleared deadline for "${project.name}"`,
        actorId: admin.id,
        projectId,
      },
    });
  });

  revalidateProjectPaths(projectId);
  return { success: true };
}

/**
 * Updates a project's completion progress percentage (0-100) directly in PostgreSQL.
 */
export async function updateProjectProgressAction(
  projectId: string,
  progressValue: number | string
): Promise<{ success: boolean; error?: string; progress?: number }> {
  const admin = await requireRole(Role.ADMIN);

  const parsed = updateProjectProgressSchema.safeParse({
    projectId,
    progress: progressValue,
  });

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Progress must be between 0 and 100.",
    };
  }

  const project = await prisma.project.findUnique({
    where: { id: parsed.data.projectId },
    select: { id: true, name: true },
  });

  if (!project) {
    return { success: false, error: "Project not found." };
  }

  await prisma.$transaction(async (tx) => {
    await tx.project.update({
      where: { id: parsed.data.projectId },
      data: { progress: parsed.data.progress },
    });

    await tx.activity.create({
      data: {
        category: "Project progress updated",
        action: `updated progress of "${project.name}" to ${parsed.data.progress}%`,
        actorId: admin.id,
        projectId: parsed.data.projectId,
      },
    });
  });

  revalidateProjectPaths(parsed.data.projectId);
  return { success: true, progress: parsed.data.progress };
}

/**
 * Archives a project instead of permanently deleting it to preserve task history.
 */
export async function archiveProjectAction(
  projectId: string
): Promise<{ success: boolean; error?: string }> {
  return changeProjectStatusAction(projectId, ProjectStatus.ARCHIVED);
}

/**
 * Adds a comment to a project. Permitted for ADMIN or assigned EMPLOYEE members.
 */
export async function addProjectCommentAction(
  _prevState: ProjectFormState,
  formData: FormData
): Promise<ProjectFormState> {
  const user = await requireAuth();

  const parsed = addProjectCommentSchema.safeParse({
    projectId: formData.get("projectId"),
    content: formData.get("content"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid comment.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const { projectId, content } = parsed.data;

  const project = await prisma.project.findFirst({
    where: {
      id: projectId,
      ...(user.role === Role.EMPLOYEE
        ? { members: { some: { userId: user.id } } }
        : {}),
    },
    select: {
      id: true,
      name: true,
      members: { select: { userId: true } },
    },
  });

  if (!project) {
    return { error: "You are not authorized to comment on this project." };
  }

  await prisma.$transaction(async (tx) => {
    await tx.projectComment.create({
      data: {
        projectId,
        authorId: user.id,
        content,
      },
    });

    await tx.activity.create({
      data: {
        category: "Comment added",
        action: `commented on "${project.name}"`,
        actorId: user.id,
        projectId,
      },
    });

    const adminIds = await getActiveAdminIds(tx);
    const memberIds = project.members.map((m) => m.userId);
    await notifyUsers({
      db: tx,
      recipientIds: [...memberIds, ...adminIds],
      actorId: user.id,
      title: `New comment on ${project.name}`,
      message: `${user.name ?? user.email} commented on project "${project.name}".`,
      type: NotificationType.COMMENT_ADDED,
      projectId,
    });
  });

  revalidateProjectPaths(projectId);
  return { success: true, message: "Comment posted." };
}

/**
 * Safely associates an existing project (including legacy projects without a customer)
 * with an active registered customer without modifying historical tasks or comments.
 */
export async function assignProjectCustomerAction(
  projectId: string,
  customerId: string,
  branchId?: string
): Promise<{ success: boolean; error?: string }> {
  const admin = await requireRole(Role.ADMIN);

  const trimmedCustomerId = customerId.trim();
  const trimmedBranchId = branchId?.trim() || "";
  if (!trimmedCustomerId) {
    return { success: false, error: "Please select a customer." };
  }

  const [project, customer] = await Promise.all([
    prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, name: true, customerId: true },
    }),
    prisma.customer.findUnique({
      where: { id: trimmedCustomerId },
      select: { id: true, name: true, customerCode: true, status: true },
    }),
  ]);

  if (!project) {
    return { success: false, error: "Project not found." };
  }

  if (!customer || customer.status !== CustomerStatus.ACTIVE) {
    return { success: false, error: "Selected customer must be active." };
  }

  let verifiedBranchId: string | null = null;
  if (trimmedBranchId) {
    const branch = await prisma.customerBranch.findFirst({
      where: {
        id: trimmedBranchId,
        customerId: customer.id,
        status: CustomerStatus.ACTIVE,
      },
      select: { id: true },
    });
    if (!branch) {
      return {
        success: false,
        error: "Selected branch must belong to the chosen customer.",
      };
    }
    verifiedBranchId = branch.id;
  }

  await prisma.$transaction(async (tx) => {
    await tx.project.update({
      where: { id: project.id },
      data: {
        customerId: customer.id,
        branchId: verifiedBranchId,
      },
    });

    await tx.activity.create({
      data: {
        category: "Customer linked",
        action: `associated "${project.name}" with customer ${customer.customerCode} (${customer.name})`,
        actorId: admin.id,
        customerId: customer.id,
        branchId: verifiedBranchId,
        projectId: project.id,
      },
    });
  });

  revalidateProjectPaths(project.id, [project.customerId, customer.id]);
  return { success: true };
}
