"use client";

import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCheck,
  CheckCircle2,
  ClipboardCheck,
  FolderKanban,
  MessageSquare,
} from "lucide-react";
import type { NotificationType, Role } from "@prisma/client";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/app/actions/notifications";
import {
  getNotificationHref,
  getNotificationTypeLabel,
  isUrgentNotificationPriority,
  type HeaderNotificationsData,
  type SerializedNotification,
} from "@/lib/notifications-types";

interface NotificationBellProps {
  role: Role;
  initialData: HeaderNotificationsData;
}

function NotificationIcon({
  type,
  urgent,
}: {
  type: NotificationType;
  urgent: boolean;
}) {
  if (urgent) {
    return <AlertTriangle className="h-4 w-4 text-destructive" aria-hidden="true" />;
  }
  switch (type) {
    case "TASK_OVERDUE":
      return <AlertTriangle className="h-4 w-4 text-destructive" aria-hidden="true" />;
    case "TASK_APPROVED":
    case "ISSUE_RESOLVED":
      return <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />;
    case "TASK_SUBMITTED_FOR_REVIEW":
      return <ClipboardCheck className="h-4 w-4 text-warning" aria-hidden="true" />;
    case "COMMENT_ADDED":
    case "COMMENT_REPLY":
      return <MessageSquare className="h-4 w-4 text-accent" aria-hidden="true" />;
    case "PROJECT_ASSIGNED":
      return <FolderKanban className="h-4 w-4 text-accent" aria-hidden="true" />;
    default:
      return <Bell className="h-4 w-4 text-accent" aria-hidden="true" />;
  }
}

function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

type OptimisticNotificationAction =
  | { type: "markOne"; id: string }
  | { type: "markAll" };

export function NotificationBell({ role, initialData }: NotificationBellProps) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [optimisticData, addOptimistic] = useOptimistic(
    initialData,
    (
      state: HeaderNotificationsData,
      action: OptimisticNotificationAction,
    ): HeaderNotificationsData => {
      if (action.type === "markAll") {
        return {
          unreadCount: 0,
          items: state.items.map((item) => ({ ...item, isRead: true })),
        };
      }
      const target = state.items.find((item) => item.id === action.id);
      if (!target || target.isRead) {
        return state;
      }
      return {
        unreadCount: Math.max(0, state.unreadCount - 1),
        items: state.items.map((item) =>
          item.id === action.id ? { ...item, isRead: true } : item,
        ),
      };
    },
  );

  const { items, unreadCount } = optimisticData;

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const notificationsPageHref =
    role === "ADMIN" ? "/admin/notifications" : "/employee/notifications";

  function handleMarkAllRead() {
    if (unreadCount === 0) return;

    startTransition(async () => {
      addOptimistic({ type: "markAll" });
      await markAllNotificationsReadAction();
      router.refresh();
    });
  }

  function handleItemClick(notification: SerializedNotification) {
    const targetHref = getNotificationHref(notification, role);
    setOpen(false);

    if (!notification.isRead) {
      startTransition(() => {
        addOptimistic({ type: "markOne", id: notification.id });
        void markNotificationReadAction(notification.id);
      });
    }

    router.push(targetHref);
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-label={
          unreadCount > 0
            ? `Notifications (${unreadCount} unread)`
            : "Notifications"
        }
        className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-white text-muted-foreground transition-colors hover:border-accent/60 hover:bg-secondary hover:text-accent"
      >
        <Bell className="h-4.5 w-4.5" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-border bg-white shadow-xl sm:w-96">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-foreground">
                Notifications
              </h2>
              {unreadCount > 0 && (
                <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-foreground">
                  {unreadCount} unread
                </span>
              )}
            </div>
            <button
              type="button"
              disabled={unreadCount === 0 || isPending}
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-accent transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-40"
            >
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Mark all read
            </button>
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-border">
            {items.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <Bell
                  className="mx-auto h-7 w-7 text-muted-foreground/60"
                  aria-hidden="true"
                />
                <p className="mt-2 text-sm font-medium text-foreground/85">
                  You&apos;re all caught up
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Updates on assignments, comments, reviews, and deadlines will appear here.
                </p>
              </div>
            ) : (
              items.map((item) => {
                const isUrgent = isUrgentNotificationPriority(item.priority);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleItemClick(item)}
                    className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-background ${
                      isUrgent
                        ? "border-l-4 border-l-destructive bg-destructive/10"
                        : item.isRead
                          ? "bg-white"
                          : "bg-secondary"
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                        isUrgent ? "bg-destructive/15" : "bg-secondary"
                      }`}
                    >
                      <NotificationIcon type={item.type} urgent={isUrgent} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[11px] font-semibold uppercase tracking-wide ${
                            isUrgent ? "text-destructive" : "text-accent"
                          }`}
                        >
                          {isUrgent ? `${item.priority} • ` : ""}
                          {getNotificationTypeLabel(item.type)}
                        </span>
                        <span className="shrink-0 text-[11px] text-muted-foreground/80">
                          {formatRelativeDate(item.createdAt)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs font-semibold text-foreground">
                        {item.title}
                      </p>
                      <p className="mt-0.5 line-clamp-3 text-xs text-muted-foreground">
                        {item.message}
                      </p>
                    </div>
                    {!item.isRead ? (
                      <span
                        className={`mt-2 h-2 w-2 shrink-0 rounded-full ${
                          isUrgent ? "bg-destructive" : "bg-accent"
                        }`}
                        aria-label="Unread"
                      />
                    ) : (
                      <Check
                        className="mt-1.5 h-3.5 w-3.5 shrink-0 text-muted-foreground/60"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })
            )}
          </div>

          <div className="border-t border-border bg-background px-4 py-2.5 text-center">
            <Link
              href={notificationsPageHref}
              onClick={() => setOpen(false)}
              className="text-xs font-semibold text-accent hover:text-foreground"
            >
              View all notifications
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
