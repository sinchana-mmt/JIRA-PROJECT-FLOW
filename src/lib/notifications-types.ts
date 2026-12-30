import type {
  NotificationPriority,
  NotificationType,
  Role,
} from "@prisma/client";

export type NotificationFilter = "all" | "unread";

export interface SerializedNotification {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  priority: NotificationPriority;
  projectId: string | null;
  projectName: string | null;
  taskId: string | null;
  taskIssueKey: string | null;
  taskTitle: string | null;
  dailyFollowupId: string | null;
  issueId: string | null;
  issueTicketKey: string | null;
  issueTitle: string | null;
  customerIssueId: string | null;
  customerIssueTitle: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface HeaderNotificationsData {
  unreadCount: number;
  items: SerializedNotification[];
}

export function isUrgentNotificationPriority(
  priority: NotificationPriority | undefined | null,
): boolean {
  return priority === "URGENT" || priority === "CRITICAL";
}

export function getNotificationHref(
  notification: Pick<
    SerializedNotification,
    "taskId" | "projectId" | "dailyFollowupId" | "issueId"
  > & {
    customerIssueId?: string | null;
    issueTicketKey?: string | null;
    type?: NotificationType;
  },
  role: Role | "ADMIN" | "EMPLOYEE",
): string {
  const basePath = role === "ADMIN" ? "/admin" : "/employee";

  if (notification.customerIssueId) {
    return `${basePath}/issueflow/${notification.customerIssueId}`;
  }
  if (notification.issueId) {
    return `${basePath}/issues/${notification.issueTicketKey ?? notification.issueId}`;
  }
  if (notification.dailyFollowupId) {
    return role === "ADMIN"
      ? `/admin/daily-followups/${notification.dailyFollowupId}`
      : `/employee/daily-followup?entry=${notification.dailyFollowupId}`;
  }
  if (notification.taskId) {
    const isComment =
      notification.type === "COMMENT_ADDED" ||
      notification.type === "COMMENT_REPLY";
    return isComment
      ? `${basePath}/tasks/${notification.taskId}?open=comments`
      : `${basePath}/tasks/${notification.taskId}`;
  }
  if (notification.projectId) {
    return `${basePath}/projects/${notification.projectId}`;
  }
  return `${basePath}/notifications`;
}

export function getNotificationTypeLabel(type: NotificationType): string {
  switch (type) {
    case "TASK_ASSIGNED":
      return "Task assigned";
    case "PROJECT_ASSIGNED":
      return "Project assigned";
    case "COMMENT_ADDED":
      return "New comment";
    case "COMMENT_REPLY":
      return "Comment reply";
    case "TASK_PRIORITY_CHANGED":
      return "Priority changed";
    case "TASK_DEADLINE_CHANGED":
      return "Deadline changed";
    case "TASK_REASSIGNED":
      return "Task reassigned";
    case "TASK_SUBMITTED_FOR_REVIEW":
      return "Submitted for review";
    case "TASK_APPROVED":
      return "Task approved";
    case "TASK_CHANGES_REQUESTED":
      return "Changes requested";
    case "TASK_OVERDUE":
      return "Task overdue";
    case "DAILY_FOLLOWUP_SUBMITTED":
      return "Daily follow-up";
    case "DAILY_FOLLOWUP_REVIEWED":
      return "Follow-up reviewed";
    case "ISSUE_REPORTED":
      return "Issue reported";
    case "ISSUE_ASSIGNED":
      return "Issue assigned";
    case "ISSUE_UPDATED":
      return "Issue updated";
    case "ISSUE_RESOLVED":
      return "Issue resolved";
    case "STORY_UPDATED":
      return "Story updated";
    case "BUG_REPORTED":
      return "Bug reported";
    case "BUG_ASSIGNED":
      return "Bug assigned";
    case "BUG_UPDATED":
      return "Bug updated";
    case "BUG_SUBMITTED_FOR_REVIEW":
      return "Bug submitted for review";
    case "BUG_REVIEWER_ASSIGNED":
      return "Bug reviewer assigned";
    case "BUG_CHANGES_REQUESTED":
      return "Bug changes requested";
    case "BUG_VERIFIED":
      return "Bug verified";
    case "BUG_CLOSED":
      return "Bug closed";
    case "CUSTOMER_ISSUE_CREATED":
      return "Customer issue created";
    case "CUSTOMER_ISSUE_ASSIGNED":
      return "Customer issue assigned";
    case "CUSTOMER_ISSUE_REASSIGNED":
      return "Customer issue reassigned";
    case "CUSTOMER_ISSUE_ESCALATED":
      return "Customer issue escalated";
    case "CUSTOMER_ISSUE_COMMENT":
      return "Customer issue comment";
    case "CUSTOMER_ISSUE_PRIORITY_CHANGED":
      return "Issue priority changed";
    case "CUSTOMER_ISSUE_STATUS_CHANGED":
      return "Issue status changed";
    case "CUSTOMER_ISSUE_CLOSED":
      return "Customer issue closed";
    case "CUSTOMER_ISSUE_REOPENED":
      return "Customer issue reopened";
    default:
      return "Notification";
  }
}
