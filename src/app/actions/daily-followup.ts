"use server";

import { revalidatePath } from "next/cache";
import { FollowUpStatus, NotificationType, Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import {
  getServerTodayIso,
  getWorkspaceFollowUpSettings,
} from "@/lib/daily-followup";
import { getActiveAdminIds, notifyUsers } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import {
  createDailyFollowUpSchema,
  reviewDailyFollowUpSchema,
  validateFollowUpEntryDate,
} from "@/lib/validations/daily-followup";

export interface DailyFollowUpActionState {
  success?: boolean;
  entryId?: string;
  error?: string;
  message?: string;
  fieldErrors?: Record<string, string[]>;
}

function collectFieldErrors(
  issues: Array<{ path: PropertyKey[]; message: string }>,
): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message];
  }
  return fieldErrors;
}

function revalidateFollowUpPaths(followUpId?: string) {
  revalidatePath("/employee/daily-followup");
  revalidatePath("/admin/daily-followups");
  revalidatePath("/admin/settings");
  revalidatePath("/admin", "layout");
  revalidatePath("/employee", "layout");
  revalidatePath("/admin/notifications");
  revalidatePath("/employee/notifications");
  if (followUpId) {
    revalidatePath(`/admin/daily-followups/${followUpId}`);
  }
}

/**
 * Employee submits a daily work follow-up / documentation log.
 * Identity is derived strictly from the authenticated user (`user.id`).
 */
export async function createDailyFollowUpAction(
  _prevState: DailyFollowUpActionState,
  formData: FormData,
): Promise<DailyFollowUpActionState> {
  const employee = await requireRole(Role.EMPLOYEE);

  const parsed = createDailyFollowUpSchema.safeParse({
    entryDate: formData.get("entryDate"),
    projectId: formData.get("projectId"),
    taskId: formData.get("taskId") ?? "",
    reportedIssue: formData.get("reportedIssue") ?? "",
    workCompleted: formData.get("workCompleted"),
    workInProgress: formData.get("workInProgress") ?? "",
    issuesFaced: formData.get("issuesFaced") ?? "",
    blockers: formData.get("blockers") ?? "",
    followUpRequired: formData.get("followUpRequired") ?? "",
    tomorrowsPlan: formData.get("tomorrowsPlan") ?? "",
    hoursSpent: formData.get("hoursSpent") || 0,
    minutesSpent: formData.get("minutesSpent") || 0,
    additionalNotes: formData.get("additionalNotes") ?? "",
  });

  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields before submitting.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const data = parsed.data;
  const settings = await getWorkspaceFollowUpSettings();
  const todayIso = getServerTodayIso();

  const dateValidation = validateFollowUpEntryDate({
    entryDate: data.entryDate,
    todayIso,
    allowBackdatedFollowups: settings.allowBackdatedFollowups,
  });

  if (!dateValidation.valid) {
    return {
      error: dateValidation.error,
      fieldErrors: { entryDate: [dateValidation.error] },
    };
  }

  // Verify employee is authorized for the selected project
  const authorizedProject = await prisma.project.findFirst({
    where: {
      id: data.projectId,
      OR: [
        { members: { some: { userId: employee.id } } },
        { tasks: { some: { assigneeId: employee.id } } },
      ],
    },
    select: { id: true, name: true },
  });

  if (!authorizedProject) {
    return {
      error: "You can only document work on projects assigned to you.",
      fieldErrors: { projectId: ["Selected project is not assigned to you."] },
    };
  }

  // Verify optional taskId belongs to the employee & selected project
  let verifiedTaskId: string | null = null;
  if (data.taskId) {
    const assignedTask = await prisma.task.findFirst({
      where: {
        id: data.taskId,
        projectId: authorizedProject.id,
        assigneeId: employee.id,
      },
      select: { id: true },
    });
    if (!assignedTask) {
      return {
        error:
          "Selected task must be assigned to you within the selected project.",
        fieldErrors: { taskId: ["Invalid task selection."] },
      };
    }
    verifiedTaskId = assignedTask.id;
  }

  const totalMinutes = data.hoursSpent * 60 + data.minutesSpent;
  const normalizedMinutes = totalMinutes > 0 ? totalMinutes : null;
  const initialStatus =
    data.followUpRequired || data.blockers
      ? FollowUpStatus.FOLLOW_UP_NEEDED
      : FollowUpStatus.SUBMITTED;

  let createdId: string;
  try {
    createdId = await prisma.$transaction(async (tx) => {
      const created = await tx.dailyFollowUp.create({
        data: {
          entryDate: dateValidation.dateValue,
          employeeId: employee.id,
          projectId: authorizedProject.id,
          taskId: verifiedTaskId,
          reportedIssue: data.reportedIssue,
          workCompleted: data.workCompleted,
          workInProgress: data.workInProgress,
          issuesFaced: data.issuesFaced,
          blockers: data.blockers,
          followUpRequired: data.followUpRequired,
          tomorrowsPlan: data.tomorrowsPlan,
          timeSpentMinutes: normalizedMinutes,
          additionalNotes: data.additionalNotes,
          status: initialStatus,
        },
        select: { id: true },
      });

      const employeeName = employee.name ?? employee.email;
      await tx.activity.create({
        data: {
          category: "Daily follow-up",
          action: `submitted daily follow-up (${data.entryDate}) on "${authorizedProject.name}"`,
          actorId: employee.id,
          projectId: authorizedProject.id,
          taskId: verifiedTaskId,
        },
      });

      const adminIds = await getActiveAdminIds(tx);
      const flags: string[] = [];
      if (data.blockers) flags.push("Blocker reported");
      if (data.followUpRequired) flags.push("Follow-up requested");
      if (data.reportedIssue) flags.push(`New issue: ${data.reportedIssue}`);

      await notifyUsers({
        db: tx,
        recipientIds: adminIds,
        actorId: employee.id,
        title: `Daily follow-up: ${employeeName} (${data.entryDate})`,
        message:
          flags.length > 0
            ? `${employeeName} documented work on "${authorizedProject.name}" (${flags.join(" · ")}).`
            : `${employeeName} submitted daily work documentation for "${authorizedProject.name}".`,
        type: NotificationType.DAILY_FOLLOWUP_SUBMITTED,
        projectId: authorizedProject.id,
        taskId: verifiedTaskId,
        dailyFollowupId: created.id,
      });

      return created.id;
    });
  } catch (error) {
    console.error("Create daily follow-up error:", error);
    return {
      error: "Unable to save daily follow-up right now. Please try again.",
    };
  }

  revalidateFollowUpPaths(createdId);
  return {
    success: true,
    entryId: createdId,
    message: "Daily work follow-up submitted successfully.",
  };
}

/**
 * Admin updates follow-up review status and optional response note, notifying the employee.
 */
export async function reviewDailyFollowUpAction(
  _prevState: DailyFollowUpActionState,
  formData: FormData,
): Promise<DailyFollowUpActionState> {
  const admin = await requireRole(Role.ADMIN);

  const parsed = reviewDailyFollowUpSchema.safeParse({
    followUpId: formData.get("followUpId"),
    status: formData.get("status"),
    adminNote: formData.get("adminNote") ?? "",
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid review submission.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const { followUpId, status, adminNote } = parsed.data;

  const existing = await prisma.dailyFollowUp.findUnique({
    where: { id: followUpId },
    select: {
      id: true,
      entryDate: true,
      employeeId: true,
      projectId: true,
      taskId: true,
      project: { select: { name: true } },
    },
  });

  if (!existing) {
    return { error: "Daily follow-up entry not found." };
  }

  const entryDay = existing.entryDate.toISOString().slice(0, 10);

  await prisma.$transaction(async (tx) => {
    await tx.dailyFollowUp.update({
      where: { id: followUpId },
      data: {
        status,
        adminNote,
        reviewedById: admin.id,
        reviewedAt: new Date(),
      },
    });

    await tx.activity.create({
      data: {
        category: "Daily follow-up",
        action: `marked daily follow-up (${entryDay}) as ${status.replaceAll("_", " ")}`,
        actorId: admin.id,
        projectId: existing.projectId,
        taskId: existing.taskId,
      },
    });

    await notifyUsers({
      db: tx,
      recipientIds: [existing.employeeId],
      actorId: admin.id,
      title: `Follow-up ${status.replaceAll("_", " ").toLowerCase()}: ${entryDay}`,
      message: `${admin.name ?? admin.email} updated your ${entryDay} follow-up on "${existing.project.name}" to ${status.replaceAll("_", " ")}.${adminNote ? ` Note: ${adminNote}` : ""}`,
      type: NotificationType.DAILY_FOLLOWUP_REVIEWED,
      projectId: existing.projectId,
      taskId: existing.taskId,
      dailyFollowupId: followUpId,
    });
  });

  revalidateFollowUpPaths(followUpId);
  return {
    success: true,
    entryId: followUpId,
    message: "Follow-up review saved and employee notified.",
  };
}

/**
 * Admin toggle permitting or restricting backdated daily follow-up entries.
 */
export async function updateFollowUpSettingsAction(
  allowBackdatedFollowups: boolean,
): Promise<{ success: boolean; error?: string }> {
  const admin = await requireRole(Role.ADMIN);

  await prisma.workspaceSettings.upsert({
    where: { id: "default" },
    update: {
      allowBackdatedFollowups: Boolean(allowBackdatedFollowups),
      updatedById: admin.id,
    },
    create: {
      id: "default",
      allowBackdatedFollowups: Boolean(allowBackdatedFollowups),
      updatedById: admin.id,
    },
  });

  revalidateFollowUpPaths();
  return { success: true };
}
