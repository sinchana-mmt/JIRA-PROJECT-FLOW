"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  FolderKanban,
  MessageSquare,
} from "lucide-react";
import type { NotificationType, Role } from "@prisma/client";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
  runOverdueCheckAction,
} from "@/app/actions/notifications";
import {
  getNotificationHref,
  getNotificationTypeLabel,
  isUrgentNotificationPriority,
  type NotificationFilter,
  type SerializedNotification,
} from "@/lib/notifications-types";

interface NotificationsPageClientProps {
  role: Role;
  items: SerializedNotification[];
  total: number;
  unreadCount: number;
  filter: NotificationFilter;
  page: number;
  totalPages: number;
}

function TypeBadge({ type }: { type: NotificationType }) {
  const styles: Record<NotificationType, string> = {
    TASK_ASSIGNED: "bg-secondary text-foreground",
    PROJECT_ASSIGNED: "bg-secondary text-foreground",
    COMMENT_ADDED: "bg-secondary text-foreground",
    COMMENT_REPLY: "bg-secondary text-foreground",
    TASK_PRIORITY_CHANGED: "bg-warning/15 text-foreground",
    TASK_DEADLINE_CHANGED: "bg-warning/15 text-orange-700",
    TASK_REASSIGNED: "bg-secondary text-foreground",
    TASK_SUBMITTED_FOR_REVIEW: "bg-warning/15 text-foreground",
    TASK_APPROVED: "bg-success/12 text-success",
    TASK_CHANGES_REQUESTED: "bg-destructive/12 text-destructive",
    TASK_OVERDUE: "bg-destructive/15 text-destructive",
    DAILY_FOLLOWUP_SUBMITTED: "bg-secondary text-foreground",
    DAILY_FOLLOWUP_REVIEWED: "bg-success/12 text-success",
    ISSUE_REPORTED: "bg-warning/15 text-foreground",
    ISSUE_ASSIGNED: "bg-secondary text-foreground",
    ISSUE_UPDATED: "bg-secondary text-foreground",
    ISSUE_RESOLVED: "bg-success/12 text-success",
    STORY_UPDATED: "bg-secondary text-foreground",
    BUG_REPORTED: "bg-warning/15 text-foreground",
    BUG_ASSIGNED: "bg-secondary text-foreground",
    BUG_UPDATED: "bg-secondary text-foreground",
    BUG_SUBMITTED_FOR_REVIEW: "bg-warning/15 text-foreground",
    BUG_REVIEWER_ASSIGNED: "bg-secondary text-foreground",
    BUG_CHANGES_REQUESTED: "bg-destructive/12 text-destructive",
    BUG_VERIFIED: "bg-success/12 text-success",
    BUG_CLOSED: "bg-secondary text-muted-foreground",
    CUSTOMER_ISSUE_CREATED: "bg-warning/15 text-foreground",
    CUSTOMER_ISSUE_ASSIGNED: "bg-secondary text-foreground",
    CUSTOMER_ISSUE_REASSIGNED: "bg-secondary text-foreground",
    CUSTOMER_ISSUE_ESCALATED: "bg-destructive/12 text-destructive",
    CUSTOMER_ISSUE_COMMENT: "bg-secondary text-foreground",
    CUSTOMER_ISSUE_PRIORITY_CHANGED: "bg-warning/15 text-foreground",
    CUSTOMER_ISSUE_STATUS_CHANGED: "bg-secondary text-foreground",
    CUSTOMER_ISSUE_CLOSED: "bg-success/12 text-success",
    CUSTOMER_ISSUE_REOPENED: "bg-warning/15 text-foreground",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
        styles[type] ?? "bg-secondary text-foreground/85"
      }`}
    >
      {getNotificationTypeLabel(type)}
    </span>
  );
}

function NotificationRowIcon({
  type,
  urgent,
}: {
  type: NotificationType;
  urgent: boolean;
}) {
  if (urgent) {
    return <AlertTriangle className="h-4.5 w-4.5 text-destructive" aria-hidden="true" />;
  }
  switch (type) {
    case "TASK_OVERDUE":
      return <AlertTriangle className="h-4.5 w-4.5 text-destructive" aria-hidden="true" />;
    case "TASK_APPROVED":
    case "ISSUE_RESOLVED":
      return <CheckCircle2 className="h-4.5 w-4.5 text-success" aria-hidden="true" />;
    case "TASK_SUBMITTED_FOR_REVIEW":
      return <ClipboardCheck className="h-4.5 w-4.5 text-warning" aria-hidden="true" />;
    case "COMMENT_ADDED":
    case "COMMENT_REPLY":
      return <MessageSquare className="h-4.5 w-4.5 text-accent" aria-hidden="true" />;
    case "PROJECT_ASSIGNED":
      return <FolderKanban className="h-4.5 w-4.5 text-accent" aria-hidden="true" />;
    default:
      return <Bell className="h-4.5 w-4.5 text-accent" aria-hidden="true" />;
  }
}

export function NotificationsPageClient({
  role,
  items,
  total,
  unreadCount,
  filter,
  page,
  totalPages,
}: NotificationsPageClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const basePath = role === "ADMIN" ? "/admin/notifications" : "/employee/notifications";

  function buildPageHref(nextFilter: NotificationFilter, nextPage: number) {
    const params = new URLSearchParams();
    if (nextFilter === "unread") {
      params.set("filter", "unread");
    }
    if (nextPage > 1) {
      params.set("page", String(nextPage));
    }
    const qs = params.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  }

  function handleMarkRead(id: string) {
    startTransition(async () => {
      await markNotificationReadAction(id);
      router.refresh();
    });
  }

  function handleMarkAllRead() {
    startTransition(async () => {
      const result = await markAllNotificationsReadAction();
      if (result.message) {
        setStatusMessage(result.message);
      }
      router.refresh();
    });
  }

  function handleRunOverdueCheck() {
    startTransition(async () => {
      const result = await runOverdueCheckAction();
      if (result.message) {
        setStatusMessage(result.message);
      }
      router.refresh();
    });
  }

  function handleOpenTarget(item: SerializedNotification) {
    if (!item.isRead) {
      void markNotificationReadAction(item.id);
    }
  }

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-foreground">
            Notification Center
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {unreadCount > 0
              ? `You have ${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}.`
              : "All notifications have been read."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-xl border border-border bg-background p-1">
            <Link
              href={buildPageHref("all", 1)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                filter === "all"
                  ? "bg-white text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              All ({total})
            </Link>
            <Link
              href={buildPageHref("unread", 1)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                filter === "unread"
                  ? "bg-white text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Unread ({unreadCount})
            </Link>
          </div>

          <button
            type="button"
            disabled={unreadCount === 0 || isPending}
            onClick={handleMarkAllRead}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-semibold text-foreground/85 transition-colors hover:border-accent/60 hover:bg-secondary hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CheckCheck className="h-4 w-4" aria-hidden="true" />
            Mark all as read
          </button>

          {role === "ADMIN" && (
            <button
              type="button"
              disabled={isPending}
              onClick={handleRunOverdueCheck}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Clock className="h-4 w-4" aria-hidden="true" />
              Check Overdue Tasks
            </button>
          )}
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-xl border border-accent/45 bg-secondary px-4 py-3 text-xs font-medium text-foreground">
          {statusMessage}
        </div>
      )}

      {/* List */}
      <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-xs">
        {items.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-muted-foreground/80">
              <Bell className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-sm font-semibold text-foreground">
              {filter === "unread"
                ? "No unread notifications"
                : "No notifications yet"}
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {filter === "unread"
                ? "Switch to All to review previously read updates."
                : "When assignments, comments, status changes, or overdue alerts happen, they will show up here."}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {items.map((item) => {
              const hasTarget = Boolean(
                item.issueId || item.taskId || item.projectId || item.dailyFollowupId,
              );
              const isUrgent = isUrgentNotificationPriority(item.priority);
              const targetHref = getNotificationHref(item, role);
              const targetLabel = item.issueId
                ? "View Issue"
                : item.dailyFollowupId
                  ? "View Follow-up"
                  : item.taskId
                    ? "View Task"
                    : "View Project";

              return (
                <li
                  key={item.id}
                  className={`flex flex-col gap-3 px-5 py-4 transition-colors sm:flex-row sm:items-center sm:justify-between ${
                    isUrgent
                      ? "border-l-4 border-l-destructive bg-destructive/10"
                      : item.isRead
                        ? "bg-white"
                        : "bg-secondary"
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        isUrgent ? "bg-destructive/15" : "bg-secondary"
                      }`}
                    >
                      <NotificationRowIcon type={item.type} urgent={isUrgent} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <TypeBadge type={item.type} />
                        {isUrgent && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-destructive/40 bg-destructive px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                            {item.priority}
                          </span>
                        )}
                        {!item.isRead && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-white">
                            New
                          </span>
                        )}
                        {item.taskIssueKey && (
                          <span className="rounded-md bg-secondary px-2 py-0.5 text-[11px] font-semibold text-foreground/85">
                            {item.taskIssueKey}
                          </span>
                        )}
                        {item.projectName && (
                          <span className="text-xs font-medium text-muted-foreground">
                            {item.projectName}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1.5 text-sm font-semibold text-foreground">
                        {item.title}
                      </h3>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                        {item.message}
                      </p>
                      <p className="mt-1.5 text-[11px] text-muted-foreground/80">
                        {new Date(item.createdAt).toLocaleString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2 sm:pl-4">
                    {!item.isRead && (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleMarkRead(item.id)}
                        className="inline-flex items-center gap-1 rounded-xl border border-border bg-white px-3 py-1.5 text-xs font-medium text-foreground/85 hover:bg-background disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Mark read
                      </button>
                    )}
                    {hasTarget && (
                      <Link
                        href={targetHref}
                        onClick={() => handleOpenTarget(item)}
                        className="inline-flex items-center gap-1 rounded-xl bg-secondary px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-accent/20"
                      >
                        <span>{targetLabel}</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between rounded-2xl border border-border bg-white px-4 py-3 text-xs text-muted-foreground">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            {page > 1 ? (
              <Link
                href={buildPageHref(filter, page - 1)}
                className="inline-flex items-center gap-1 rounded-xl border border-border bg-white px-3 py-1.5 font-medium text-foreground/85 hover:bg-background"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Previous
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-xl border border-border bg-background px-3 py-1.5 font-medium text-muted-foreground/80">
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Previous
              </span>
            )}
            {page < totalPages ? (
              <Link
                href={buildPageHref(filter, page + 1)}
                className="inline-flex items-center gap-1 rounded-xl border border-border bg-white px-3 py-1.5 font-medium text-foreground/85 hover:bg-background"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-xl border border-border bg-background px-3 py-1.5 font-medium text-muted-foreground/80">
                Next
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
