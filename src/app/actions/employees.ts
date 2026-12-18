"use server";

import { revalidatePath } from "next/cache";
import { Prisma, Role, TaskStatus } from "@prisma/client";
import bcrypt from "bcryptjs";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  generateInviteToken,
  generateTemporaryPassword,
} from "@/lib/employees";
import {
  createEmployeeSchema,
  updateEmployeeProfileSchema,
  updateEmployeeSchema,
} from "@/lib/validations/employee";

export interface EmployeeFormState {
  success?: boolean;
  error?: string;
  message?: string;
  fieldErrors?: Record<string, string[]>;
  createdEmployee?: {
    id: string;
    employeeId: string;
    name: string;
    email: string;
    onboardingMode: "password" | "invite" | "temp_password";
    invitePath?: string;
    temporaryPassword?: string;
  };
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

function revalidateEmployeePaths(recordId?: string) {
  revalidatePath("/admin");
  revalidatePath("/admin/employees");
  revalidatePath("/admin/projects");
  revalidatePath("/admin/tasks");
  revalidatePath("/admin/issues");
  revalidatePath("/employee/issues");
  revalidatePath("/admin/reports");
  if (recordId) {
    revalidatePath(`/admin/employees/${recordId}`);
    revalidatePath(`/admin/employees/${recordId}/edit`);
  }
}

async function resolveOrCreateDepartmentId(
  tx: Prisma.TransactionClient,
  departmentName: string | null | undefined
): Promise<string | null> {
  const trimmed = departmentName?.trim();
  if (!trimmed) return null;
  const existing = await tx.department.findFirst({
    where: { name: { equals: trimmed, mode: "insensitive" } },
    select: { id: true },
  });
  if (existing) return existing.id;
  const created = await tx.department.create({
    data: { name: trimmed },
    select: { id: true },
  });
  return created.id;
}

/**
 * Creates a new EMPLOYEE account with Employee ID, contact/department metadata,
 * and either a direct initial password, a one-time invite link, or a generated temporary password.
 * Always enforces ADMIN authorization and hardcodes Role.EMPLOYEE.
 */
export async function createEmployeeAction(
  _prevState: EmployeeFormState,
  formData: FormData
): Promise<EmployeeFormState> {
  const admin = await requireRole(Role.ADMIN);

  const parsed = createEmployeeSchema.safeParse({
    name: formData.get("name"),
    employeeId: formData.get("employeeId"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    department: formData.get("department"),
    designation: formData.get("designation"),
    joiningDate: formData.get("joiningDate"),
    image: formData.get("image") ?? "",
    isActive: formData.get("isActive") ?? "true",
    onboardingMode: formData.get("onboardingMode") ?? "password",
    password: formData.get("password") ?? "",
  });

  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields and try again.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const {
    name,
    employeeId,
    email,
    phone,
    department,
    designation,
    joiningDate,
    image,
    isActive,
    onboardingMode,
    password,
  } = parsed.data;

  try {
    const [existingEmail, existingEmployeeCode] = await Promise.all([
      prisma.user.findUnique({
        where: { email },
        select: { id: true },
      }),
      prisma.user.findUnique({
        where: { employeeId },
        select: { id: true },
      }),
    ]);

    if (existingEmail) {
      return {
        error: "An account with this email address already exists.",
        fieldErrors: {
          email: ["This email address is already registered."],
        },
      };
    }

    if (existingEmployeeCode) {
      return {
        error: `Employee ID "${employeeId}" is already assigned to another account.`,
        fieldErrors: {
          employeeId: ["This Employee ID is already in use."],
        },
      };
    }

    if (onboardingMode === "invite") {
      const { rawToken, tokenHash, expiresAt } = generateInviteToken();

      const created = await prisma.$transaction(async (tx) => {
        const departmentId = await resolveOrCreateDepartmentId(tx, department);
        const user = await tx.user.create({
          data: {
            name,
            employeeId,
            email,
            phone,
            department,
            departmentId,
            designation,
            joiningDate,
            image,
            role: Role.EMPLOYEE,
            isActive,
            passwordHash: null,
            mustChangePassword: false,
            invitedAt: new Date(),
          },
          select: { id: true, employeeId: true, name: true, email: true },
        });

        await tx.employeeInvite.create({
          data: {
            userId: user.id,
            tokenHash,
            expiresAt,
          },
        });

        await tx.activity.create({
          data: {
            category: "Employee added",
            action: `created employee ${name} (${employeeId}) with an invite link`,
            actorId: admin.id,
          },
        });

        return user;
      });

      revalidateEmployeePaths();

      return {
        success: true,
        message: "Employee created with a one-time invitation link.",
        createdEmployee: {
          id: created.id,
          employeeId: created.employeeId ?? employeeId,
          name: created.name ?? name,
          email: created.email,
          onboardingMode: "invite",
          invitePath: `/invite/${rawToken}`,
        },
      };
    }

    if (onboardingMode === "password" && password) {
      const passwordHash = await bcrypt.hash(password, 12);

      const created = await prisma.$transaction(async (tx) => {
        const departmentId = await resolveOrCreateDepartmentId(tx, department);
        const user = await tx.user.create({
          data: {
            name,
            employeeId,
            email,
            phone,
            department,
            departmentId,
            designation,
            joiningDate,
            image,
            role: Role.EMPLOYEE,
            isActive,
            passwordHash,
            mustChangePassword: false,
          },
          select: { id: true, employeeId: true, name: true, email: true },
        });

        await tx.activity.create({
          data: {
            category: "Employee added",
            action: `created employee ${name} (${employeeId})`,
            actorId: admin.id,
          },
        });

        return user;
      });

      revalidateEmployeePaths();

      return {
        success: true,
        message: "Employee account created and ready for login.",
        createdEmployee: {
          id: created.id,
          employeeId: created.employeeId ?? employeeId,
          name: created.name ?? name,
          email: created.email,
          onboardingMode: "password",
        },
      };
    }

    const temporaryPassword = generateTemporaryPassword();
    const passwordHash = await bcrypt.hash(temporaryPassword, 12);

    const created = await prisma.$transaction(async (tx) => {
      const departmentId = await resolveOrCreateDepartmentId(tx, department);
      const user = await tx.user.create({
        data: {
          name,
          employeeId,
          email,
          phone,
          department,
          departmentId,
          designation,
          joiningDate,
          image,
          role: Role.EMPLOYEE,
          isActive,
          passwordHash,
          mustChangePassword: true,
        },
        select: { id: true, employeeId: true, name: true, email: true },
      });

      await tx.activity.create({
        data: {
          category: "Employee added",
          action: `created employee ${name} (${employeeId}) with temporary password`,
          actorId: admin.id,
        },
      });

      return user;
    });

    revalidateEmployeePaths();

    return {
      success: true,
      message: "Employee created with a unique temporary password.",
      createdEmployee: {
        id: created.id,
        employeeId: created.employeeId ?? employeeId,
        name: created.name ?? name,
        email: created.email,
        onboardingMode: "temp_password",
        temporaryPassword,
      },
    };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const targetFields = Array.isArray(error.meta?.target)
        ? error.meta.target.map(String)
        : [];
      if (targetFields.includes("employeeId")) {
        return {
          error: `Employee ID "${employeeId}" is already in use.`,
          fieldErrors: { employeeId: ["This Employee ID is already registered."] },
        };
      }
      return {
        error: "An account with this email address already exists.",
        fieldErrors: {
          email: ["This email address is already registered."],
        },
      };
    }

    console.error("Create employee error:", error);
    return {
      error: "Unable to create employee right now. Please try again.",
    };
  }
}

/**
 * Updates an EMPLOYEE profile (name, employeeId, email, phone, department,
 * designation, joiningDate, image, active status).
 * Enforces ADMIN authorization and forbids modifying ADMIN or deleted accounts.
 */
export async function updateEmployeeAction(
  _prevState: EmployeeFormState,
  formData: FormData
): Promise<EmployeeFormState> {
  const admin = await requireRole(Role.ADMIN);

  const parsed = updateEmployeeSchema.safeParse({
    recordId: formData.get("recordId"),
    name: formData.get("name"),
    employeeId: formData.get("employeeId"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    department: formData.get("department"),
    designation: formData.get("designation"),
    joiningDate: formData.get("joiningDate"),
    image: formData.get("image") ?? "",
    isActive: formData.get("isActive") ?? "true",
  });

  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields and try again.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const {
    recordId,
    name,
    employeeId,
    email,
    phone,
    department,
    designation,
    joiningDate,
    image,
    isActive,
  } = parsed.data;

  try {
    const target = await prisma.user.findFirst({
      where: { id: recordId, role: Role.EMPLOYEE, deletedAt: null },
      select: { id: true },
    });

    if (!target) {
      return {
        error: "Employee account not found or cannot be modified here.",
      };
    }

    const [duplicateEmail, duplicateCode] = await Promise.all([
      prisma.user.findFirst({
        where: { email, NOT: { id: recordId } },
        select: { id: true },
      }),
      prisma.user.findFirst({
        where: { employeeId, NOT: { id: recordId } },
        select: { id: true },
      }),
    ]);

    if (duplicateEmail) {
      return {
        error: "Another account already uses this email address.",
        fieldErrors: {
          email: ["This email address is already taken by another user."],
        },
      };
    }

    if (duplicateCode) {
      return {
        error: `Employee ID "${employeeId}" is already assigned to another user.`,
        fieldErrors: {
          employeeId: ["This Employee ID is already taken."],
        },
      };
    }

    await prisma.$transaction(async (tx) => {
      const departmentId = await resolveOrCreateDepartmentId(tx, department);
      await tx.user.update({
        where: { id: recordId },
        data: {
          name,
          employeeId,
          email,
          phone,
          department,
          departmentId,
          designation,
          joiningDate,
          image,
          isActive,
        },
      });

      await tx.activity.create({
        data: {
          category: "Employee updated",
          action: `updated profile details for ${name} (${employeeId})`,
          actorId: admin.id,
        },
      });
    });

    revalidateEmployeePaths(recordId);

    return {
      success: true,
      message: "Employee profile updated successfully.",
    };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const targetFields = Array.isArray(error.meta?.target)
        ? error.meta.target.map(String)
        : [];
      if (targetFields.includes("employeeId")) {
        return {
          error: `Employee ID "${employeeId}" is already taken by another user.`,
          fieldErrors: { employeeId: ["This Employee ID is already taken."] },
        };
      }
      return {
        error: "Another account already uses this email address.",
        fieldErrors: {
          email: ["This email address is already taken by another user."],
        },
      };
    }

    console.error("Update employee error:", error);
    return {
      error: "Unable to update employee right now. Please try again.",
    };
  }
}

/**
 * Activates or deactivates an EMPLOYEE account (soft deactivation preserves history).
 */
export async function toggleEmployeeStatusAction(
  recordId: string,
  nextActive: boolean
): Promise<{ success: boolean; error?: string }> {
  await requireRole(Role.ADMIN);

  if (!recordId.trim()) {
    return { success: false, error: "Employee ID is required." };
  }

  const target = await prisma.user.findFirst({
    where: { id: recordId, role: Role.EMPLOYEE, deletedAt: null },
    select: { id: true },
  });

  if (!target) {
    return {
      success: false,
      error: "Employee account not found or cannot be modified.",
    };
  }

  await prisma.user.update({
    where: { id: recordId },
    data: { isActive: nextActive },
  });

  revalidateEmployeePaths(recordId);

  return { success: true };
}

/**
 * Safely deletes an EMPLOYEE account (ADMIN only).
 * - If the employee has historical tasks, comments, attachments, projects,
 *   follow-ups, or activity logs: performs soft deletion (`deletedAt` + `isActive=false`),
 *   unassigns open non-DONE tasks with TaskHistory entries, removes active project
 *   memberships, and preserves all historical data intact.
 * - If no historical records exist: permanently deletes the unused account.
 */
export async function deleteEmployeeAction(
  recordId: string
): Promise<{
  success: boolean;
  mode?: "soft_deleted" | "hard_deleted";
  message?: string;
  error?: string;
}> {
  const admin = await requireRole(Role.ADMIN);

  if (!recordId.trim()) {
    return { success: false, error: "Employee ID is required." };
  }

  if (recordId === admin.id) {
    return { success: false, error: "Administrators cannot delete themselves here." };
  }

  const target = await prisma.user.findFirst({
    where: { id: recordId, role: Role.EMPLOYEE, deletedAt: null },
    select: {
      id: true,
      name: true,
      email: true,
      employeeId: true,
      _count: {
        select: {
          assignedTasks: true,
          createdTasks: true,
          createdProjects: true,
          projectComments: true,
          taskComments: true,
          taskHistoryEntries: true,
          activities: true,
          attachments: true,
          dailyFollowUps: true,
          reviewedDailyFollowUps: true,
        },
      },
    },
  });

  if (!target) {
    return {
      success: false,
      error: "Employee account not found or already deleted.",
    };
  }

  const counts = target._count;
  const hasHistoricalRecords =
    counts.assignedTasks > 0 ||
    counts.createdTasks > 0 ||
    counts.createdProjects > 0 ||
    counts.projectComments > 0 ||
    counts.taskComments > 0 ||
    counts.taskHistoryEntries > 0 ||
    counts.activities > 0 ||
    counts.attachments > 0 ||
    counts.dailyFollowUps > 0 ||
    counts.reviewedDailyFollowUps > 0;

  const displayName = target.name ?? target.email;

  try {
    if (!hasHistoricalRecords) {
      await prisma.$transaction(async (tx) => {
        await tx.projectMember.deleteMany({ where: { userId: recordId } });
        await tx.employeeInvite.deleteMany({ where: { userId: recordId } });
        await tx.user.delete({ where: { id: recordId } });

        await tx.activity.create({
          data: {
            category: "Employee deleted",
            action: `deleted employee account ${displayName}${
              target.employeeId ? ` (${target.employeeId})` : ""
            }`,
            actorId: admin.id,
          },
        });
      });

      revalidateEmployeePaths();
      return {
        success: true,
        mode: "hard_deleted",
        message: `${displayName} has been permanently deleted (no historical records existed).`,
      };
    }

    await prisma.$transaction(async (tx) => {
      const openTasks = await tx.task.findMany({
        where: {
          assigneeId: recordId,
          status: { not: TaskStatus.DONE },
        },
        select: { id: true },
      });

      if (openTasks.length > 0) {
        await tx.task.updateMany({
          where: {
            id: { in: openTasks.map((t) => t.id) },
          },
          data: { assigneeId: null },
        });

        await tx.taskHistory.createMany({
          data: openTasks.map((task) => ({
            taskId: task.id,
            actorId: admin.id,
            field: "assignee",
            action: "unassigned on employee deletion",
            oldValue: displayName,
            newValue: "Unassigned",
          })),
        });
      }

      await tx.projectMember.deleteMany({ where: { userId: recordId } });
      await tx.employeeInvite.updateMany({
        where: { userId: recordId, acceptedAt: null },
        data: { expiresAt: new Date() },
      });

      await tx.user.update({
        where: { id: recordId },
        data: {
          deletedAt: new Date(),
          isActive: false,
        },
      });

      await tx.activity.create({
        data: {
          category: "Employee deleted",
          action: `soft-deleted ${displayName}${
            target.employeeId ? ` (${target.employeeId})` : ""
          }, preserved historical records, and released ${openTasks.length} open task(s)`,
          actorId: admin.id,
        },
      });
    });

    revalidateEmployeePaths(recordId);
    return {
      success: true,
      mode: "soft_deleted",
      message: `${displayName} was safely soft-deleted. Login access is blocked, open assignments were released, and all historical tasks, comments, and activity logs were preserved.`,
    };
  } catch (error) {
    console.error("Delete employee error:", error);
    return {
      success: false,
      error: "Unable to delete employee right now. Please try again.",
    };
  }
}

/**
 * Issues a fresh single-use invitation link for an EMPLOYEE account.
 */
export async function regenerateEmployeeInviteAction(recordId: string): Promise<{
  success: boolean;
  invitePath?: string;
  error?: string;
}> {
  await requireRole(Role.ADMIN);

  const target = await prisma.user.findFirst({
    where: { id: recordId, role: Role.EMPLOYEE, deletedAt: null },
    select: { id: true, passwordHash: true },
  });

  if (!target) {
    return { success: false, error: "Employee account not found." };
  }

  if (target.passwordHash) {
    return {
      success: false,
      error: "This employee has already activated their password.",
    };
  }

  const { rawToken, tokenHash, expiresAt } = generateInviteToken();

  await prisma.$transaction(async (tx) => {
    await tx.employeeInvite.updateMany({
      where: { userId: recordId, acceptedAt: null },
      data: { expiresAt: new Date() },
    });

    await tx.employeeInvite.create({
      data: {
        userId: recordId,
        tokenHash,
        expiresAt,
      },
    });

    await tx.user.update({
      where: { id: recordId },
      data: { invitedAt: new Date() },
    });
  });

  revalidateEmployeePaths(recordId);

  return {
    success: true,
    invitePath: `/invite/${rawToken}`,
  };
}

/**
 * Allows the logged-in EMPLOYEE to update only permitted personal fields
 * (name, phone, profile image URL). Never modifies role, employeeId,
 * department, designation, joiningDate, active status, or another user.
 */
export async function updateEmployeeProfileAction(
  _prevState: EmployeeFormState,
  formData: FormData
): Promise<EmployeeFormState> {
  const employee = await requireRole(Role.EMPLOYEE);

  const parsed = updateEmployeeProfileSchema.safeParse({
    name: formData.get("name"),
    phone: formData.get("phone") ?? "",
    image: formData.get("image") ?? "",
  });

  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields and try again.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  await prisma.user.update({
    where: { id: employee.id },
    data: {
      name: parsed.data.name,
      phone: parsed.data.phone,
      image: parsed.data.image,
    },
  });

  revalidatePath("/employee", "layout");
  revalidatePath("/employee/profile");

  return {
    success: true,
    message: "Your personal profile details have been updated.",
  };
}
