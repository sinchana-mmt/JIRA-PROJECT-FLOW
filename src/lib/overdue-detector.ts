import {
  NotificationPriority,
  NotificationType,
  ProjectStatus,
  Role,
  TaskStatus,
  type Prisma,
  type PrismaClient,
} from "@prisma/client";

export type NotificationDbClient = PrismaClient | Prisma.TransactionClient;

export interface NotifyUsersInput {
  recipientIds: string[];
  actorId?: string | null;
  title: string;
  message: string;
  type: NotificationType;
  priority?: NotificationPriority;
  projectId?: string | null;
  taskId?: string | null;
  dailyFollowupId?: string | null;
  issueId?: string | null;
  customerIssueId?: string | null;
  /**
   * Optional unique prefix per logical event; combined with recipientId to ensure
   * idempotency via `Notification.dedupeKey @unique` and `skipDuplicates: true`.
   */
  dedupePrefix?: string | null;
  db: NotificationDbClient;
}

export async function createNotifications(
  input: NotifyUsersInput,
): Promise<{ createdCount: number }> {
  const uniqueRecipients = Array.from(
    new Set(
      input.recipientIds.filter(
        (id): id is string => Boolean(id) && id !== input.actorId,
      ),
    ),
  );

  if (uniqueRecipients.length === 0) {
    return { createdCount: 0 };
  }

  const data: Prisma.NotificationCreateManyInput[] = uniqueRecipients.map(
    (recipientId) => ({
      recipientId,
      title: input.title,
      message: input.message,
      type: input.type,
      priority: input.priority ?? NotificationPriority.LOW,
      projectId: input.projectId ?? null,
      taskId: input.taskId ?? null,
      dailyFollowupId: input.dailyFollowupId ?? null,
      issueId: input.issueId ?? null,
      customerIssueId: input.customerIssueId ?? null,
      dedupeKey: input.dedupePrefix
        ? `${input.dedupePrefix}:${recipientId}`
        : null,
    }),
  );

  const result = await input.db.notification.createMany({
    data,
    skipDuplicates: true,
  });

  return { createdCount: result.count };
}

export interface OverdueDetectionResult {
  checkedAt: string;
  overdueTaskCount: number;
  notificationsCreated: number;
}

/**
 * Scans non-completed tasks in non-archived projects whose `dueDate < now`
 * and creates idempotent `TASK_OVERDUE` notifications keyed by
 * `overdue:<taskId>:<YYYY-MM-DD>:<recipientId>`.
 */
export async function runOverdueTaskDetection(
  db: PrismaClient,
  now: Date = new Date(),
): Promise<OverdueDetectionResult> {
  const overdueTasks = await db.task.findMany({
    where: {
      status: { not: TaskStatus.DONE },
      dueDate: { lt: now },
      project: { status: { not: ProjectStatus.ARCHIVED } },
    },
    select: {
      id: true,
      issueKey: true,
      title: true,
      dueDate: true,
      projectId: true,
      project: {
        select: {
          name: true,
        },
      },
      assignee: {
        select: {
          id: true,
          isActive: true,
        },
      },
      createdBy: {
        select: {
          id: true,
          isActive: true,
        },
      },
    },
  });

  if (overdueTasks.length === 0) {
    return {
      checkedAt: now.toISOString(),
      overdueTaskCount: 0,
      notificationsCreated: 0,
    };
  }

  const activeAdmins = await db.user.findMany({
    where: {
      role: Role.ADMIN,
      isActive: true,
    },
    select: { id: true },
  });
  const adminIds = activeAdmins.map((admin) => admin.id);

  let notificationsCreated = 0;

  for (const task of overdueTasks) {
    if (!task.dueDate) continue;

    const dueDay = task.dueDate.toISOString().slice(0, 10);
    const recipientIds: string[] = [...adminIds];

    if (task.assignee?.isActive) {
      recipientIds.push(task.assignee.id);
    }
    if (task.createdBy?.isActive) {
      recipientIds.push(task.createdBy.id);
    }

    const result = await createNotifications({
      db,
      recipientIds,
      title: `Overdue task: ${task.issueKey}`,
      message: `"${task.title}" in ${task.project.name} was due on ${dueDay} and is still open.`,
      type: NotificationType.TASK_OVERDUE,
      priority: NotificationPriority.URGENT,
      projectId: task.projectId,
      taskId: task.id,
      dedupePrefix: `overdue:${task.id}:${dueDay}`,
    });

    notificationsCreated += result.createdCount;
  }

  return {
    checkedAt: now.toISOString(),
    overdueTaskCount: overdueTasks.length,
    notificationsCreated,
  };
}
