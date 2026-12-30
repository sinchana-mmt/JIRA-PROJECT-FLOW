import "server-only";
import {
  NotificationPriority,
  NotificationType,
  Role,
  type Prisma,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  createNotifications,
  runOverdueTaskDetection,
  type NotificationDbClient,
  type OverdueDetectionResult,
} from "@/lib/overdue-detector";
import type {
  HeaderNotificationsData,
  NotificationFilter,
  SerializedNotification,
} from "@/lib/notifications-types";

const notificationSelect = {
  id: true,
  title: true,
  message: true,
  type: true,
  priority: true,
  projectId: true,
  taskId: true,
  dailyFollowupId: true,
  issueId: true,
  customerIssueId: true,
  isRead: true,
  createdAt: true,
  project: {
    select: {
      name: true,
    },
  },
  task: {
    select: {
      issueKey: true,
      title: true,
    },
  },
  issue: {
    select: {
      title: true,
      ticketKey: true,
    },
  },
  customerIssue: {
    select: {
      title: true,
      number: true,
      customer: { select: { issueKey: true, customerCode: true } },
    },
  },
} satisfies Prisma.NotificationSelect;

type NotificationRow = Prisma.NotificationGetPayload<{
  select: typeof notificationSelect;
}>;

function serializeNotification(row: NotificationRow): SerializedNotification {
  return {
    id: row.id,
    title: row.title,
    message: row.message,
    type: row.type,
    priority: row.priority,
    projectId: row.projectId,
    projectName: row.project?.name ?? null,
    taskId: row.taskId,
    taskIssueKey: row.task?.issueKey ?? null,
    taskTitle: row.task?.title ?? null,
    dailyFollowupId: row.dailyFollowupId,
    issueId: row.issueId,
    issueTicketKey: row.issue?.ticketKey ?? null,
    issueTitle: row.issue?.title ?? null,
    customerIssueId: row.customerIssueId,
    customerIssueTitle: row.customerIssue?.title ?? null,
    isRead: row.isRead,
    createdAt: row.createdAt.toISOString(),
  };
}

export interface NotifyUsersOptions {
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
  dedupePrefix?: string | null;
  db?: NotificationDbClient;
}

export async function notifyUsers(
  options: NotifyUsersOptions,
): Promise<{ createdCount: number }> {
  return createNotifications({
    recipientIds: options.recipientIds,
    actorId: options.actorId,
    title: options.title,
    message: options.message,
    type: options.type,
    priority: options.priority,
    projectId: options.projectId,
    taskId: options.taskId,
    dailyFollowupId: options.dailyFollowupId,
    issueId: options.issueId,
    customerIssueId: options.customerIssueId,
    dedupePrefix: options.dedupePrefix,
    db: options.db ?? prisma,
  });
}

export async function getActiveAdminIds(
  db: NotificationDbClient = prisma,
): Promise<string[]> {
  const admins = await db.user.findMany({
    where: {
      role: Role.ADMIN,
      isActive: true,
    },
    select: { id: true },
  });
  return admins.map((admin) => admin.id);
}

export async function getHeaderNotifications(
  userId: string,
  limit = 8,
): Promise<HeaderNotificationsData> {
  const [unreadCount, rows] = await Promise.all([
    prisma.notification.count({
      where: {
        recipientId: userId,
        isRead: false,
      },
    }),
    prisma.notification.findMany({
      where: { recipientId: userId },
      select: notificationSelect,
      orderBy: [{ createdAt: "desc" }],
      take: limit,
    }),
  ]);

  return {
    unreadCount,
    items: rows.map(serializeNotification),
  };
}

export interface PaginatedNotifications {
  items: SerializedNotification[];
  total: number;
  unreadCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export async function listUserNotifications(
  userId: string,
  options: {
    filter?: NotificationFilter;
    page?: number;
    pageSize?: number;
  } = {},
): Promise<PaginatedNotifications> {
  const filter: NotificationFilter =
    options.filter === "unread" ? "unread" : "all";
  const pageSize = Math.min(Math.max(options.pageSize ?? 15, 1), 50);
  const requestedPage = Math.max(options.page ?? 1, 1);

  const where: Prisma.NotificationWhereInput = {
    recipientId: userId,
    ...(filter === "unread" ? { isRead: false } : {}),
  };

  const [total, unreadCount] = await Promise.all([
    prisma.notification.count({ where }),
    prisma.notification.count({
      where: { recipientId: userId, isRead: false },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, totalPages);

  const rows = await prisma.notification.findMany({
    where,
    select: notificationSelect,
    orderBy: [{ createdAt: "desc" }],
    skip: (page - 1) * pageSize,
    take: pageSize,
  });

  return {
    items: rows.map(serializeNotification),
    total,
    unreadCount,
    page,
    pageSize,
    totalPages,
  };
}

export async function markNotificationAsRead(
  userId: string,
  notificationId: string,
): Promise<boolean> {
  const result = await prisma.notification.updateMany({
    where: {
      id: notificationId,
      recipientId: userId,
      isRead: false,
    },
    data: { isRead: true },
  });

  return result.count > 0;
}

export async function markAllNotificationsAsRead(
  userId: string,
): Promise<number> {
  const result = await prisma.notification.updateMany({
    where: {
      recipientId: userId,
      isRead: false,
    },
    data: { isRead: true },
  });

  return result.count;
}

export async function detectAndNotifyOverdueTasks(
  now: Date = new Date(),
): Promise<OverdueDetectionResult> {
  return runOverdueTaskDetection(prisma, now);
}

export interface IssueNotificationRules {
  ticketNotifyAdmins: boolean;
  ticketNotifyDepartment: boolean;
  ticketNotifyProjectMembers: boolean;
  bugNotifyAdmins: boolean;
  bugNotifyProjectMembers: boolean;
  bugNotifyDepartment: boolean;
}

export async function getIssueNotificationRules(
  db: NotificationDbClient = prisma,
): Promise<IssueNotificationRules> {
  const row = await db.workspaceSettings.findUnique({
    where: { id: "default" },
    select: {
      ticketNotifyAdmins: true,
      ticketNotifyDepartment: true,
      ticketNotifyProjectMembers: true,
      bugNotifyAdmins: true,
      bugNotifyProjectMembers: true,
      bugNotifyDepartment: true,
    },
  });

  return {
    ticketNotifyAdmins: row?.ticketNotifyAdmins ?? true,
    ticketNotifyDepartment: row?.ticketNotifyDepartment ?? true,
    ticketNotifyProjectMembers: row?.ticketNotifyProjectMembers ?? true,
    bugNotifyAdmins: row?.bugNotifyAdmins ?? true,
    bugNotifyProjectMembers: row?.bugNotifyProjectMembers ?? true,
    bugNotifyDepartment: row?.bugNotifyDepartment ?? false,
  };
}

/**
 * Resolves unique authorized recipient user IDs for a newly raised Ticket or Bug
 * using WorkspaceSettings rules plus record-level project/department permissions.
 */
export async function resolveIssueNotificationRecipients(params: {
  kind: "TICKET" | "BUG";
  departmentId?: string | null;
  projectId?: string | null;
  assignedToId?: string | null;
  extraRecipientIds?: Array<string | null | undefined>;
  db?: NotificationDbClient;
}): Promise<string[]> {
  const db = params.db ?? prisma;
  const rules = await getIssueNotificationRules(db);

  const includeAdmins =
    params.kind === "TICKET"
      ? rules.ticketNotifyAdmins
      : rules.bugNotifyAdmins;
  const includeDepartment =
    params.kind === "TICKET"
      ? rules.ticketNotifyDepartment
      : rules.bugNotifyDepartment;
  const includeProjectMembers =
    params.kind === "TICKET"
      ? rules.ticketNotifyProjectMembers
      : rules.bugNotifyProjectMembers;

  const [adminIds, deptMemberIds, projectMemberIds] = await Promise.all([
    includeAdmins ? getActiveAdminIds(db) : Promise.resolve([]),
    includeDepartment && params.departmentId
      ? db.user
          .findMany({
            where: {
              role: Role.EMPLOYEE,
              isActive: true,
              deletedAt: null,
              departmentId: params.departmentId,
            },
            select: { id: true },
          })
          .then((rows) => rows.map((r) => r.id))
      : Promise.resolve([]),
    includeProjectMembers && params.projectId
      ? db.projectMember
          .findMany({
            where: {
              projectId: params.projectId,
              user: { isActive: true, deletedAt: null },
            },
            select: { userId: true },
          })
          .then((rows) => rows.map((r) => r.userId))
      : Promise.resolve([]),
  ]);

  // Restrict department employees if a project is scoped?
  // Note: Admins & Project Members & Assignee always authorized; Department members authorized to route/triage the ticket.
  return Array.from(
    new Set([
      ...adminIds,
      ...deptMemberIds,
      ...projectMemberIds,
      ...(params.assignedToId ? [params.assignedToId] : []),
      ...(params.extraRecipientIds ?? []).filter((id): id is string =>
        Boolean(id)
      ),
    ])
  );
}
