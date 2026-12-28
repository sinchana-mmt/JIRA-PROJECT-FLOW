"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import type { Role, TaskStatus } from "@prisma/client";
import {
  Search,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  Paperclip,
  Calendar,
  FolderKanban,
  Pencil,
  Save,
  X,
  Loader2,
  ExternalLink,
  History,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import type { EmployeeTaskItem } from "@/lib/employee-portal";
import type { StorageStatus } from "@/lib/storage";
import type {
  TaskDueFilter,
  TaskPriorityFilter,
  TaskStatusFilter,
} from "@/lib/tasks";
import {
  canEmployeeTransitionStatus,
  isTaskOverdue,
} from "@/lib/task-utils";
import {
  employeeUpdateTaskDetailsAction,
  employeeUpdateTaskStatusAction,
} from "@/app/actions/tasks";
import {
  TaskPriorityBadge,
  TaskStatusBadge,
} from "@/components/admin/tasks/TaskBadges";
import { EmployeeTaskQuickCheckbox } from "@/components/employee/EmployeeTaskQuickCheckbox";
import { CommentsSection } from "@/components/collaboration/CommentsSection";
import { AttachmentsSection } from "@/components/collaboration/AttachmentsSection";

interface EmployeeTasksClientProps {
  tasks: EmployeeTaskItem[];
  projects: Array<{ id: string; name: string }>;
  currentUserId: string;
  currentUserRole: Role;
  storageStatus: StorageStatus;
  initialQuery: string;
  initialProjectId: string;
  initialPriority: TaskPriorityFilter;
  initialStatus: TaskStatusFilter;
  initialDueFilter: TaskDueFilter;
}

function formatDate(date: Date | null): string {
  if (!date) return "No due date";
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(date));
}

function formatDateTime(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(date));
}

function countComments(task: EmployeeTaskItem): number {
  return (
    task.comments.length +
    task.comments.reduce((sum, node) => sum + node.replies.length, 0)
  );
}

const STATUS_SELECT_OPTIONS: Array<{ value: TaskStatus; label: string }> = [
  { value: "TODO", label: "To Do" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "IN_REVIEW", label: "In Review" },
  { value: "DONE", label: "Completed" },
];

/**
 * Clean, expandable Employee My Tasks interface:
 * - Collapsed rows show title, project, status, priority, due date, comments/attachments icons & expand arrow
 * - Expanded cards show details, permitted inline task editing, status dropdown, expandable comments & activity
 * - Zero progress bars or percentage indicators
 */
export function EmployeeTasksClient({
  tasks,
  projects,
  currentUserId,
  currentUserRole,
  storageStatus,
  initialQuery,
  initialProjectId,
  initialPriority,
  initialStatus,
  initialDueFilter,
}: EmployeeTasksClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [searchInput, setSearchInput] = useState(initialQuery);

  const [expandedTaskIds, setExpandedTaskIds] = useState<Record<string, boolean>>({});
  const [openCommentsIds, setOpenCommentsIds] = useState<Record<string, boolean>>({});
  const [openActivityIds, setOpenActivityIds] = useState<Record<string, boolean>>({});
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editLabels, setEditLabels] = useState("");
  const [editWorkNote, setEditWorkNote] = useState("");
  const [taskFeedback, setTaskFeedback] = useState<Record<string, { ok?: string; err?: string }>>({});
  const [attachmentModalTaskId, setAttachmentModalTaskId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!attachmentModalTaskId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAttachmentModalTaskId(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [attachmentModalTaskId]);

  const updateUrl = (overrides: {
    q?: string;
    projectId?: string;
    priority?: TaskPriorityFilter;
    status?: TaskStatusFilter;
    due?: TaskDueFilter;
  }) => {
    const next = new URLSearchParams();
    const q = overrides.q !== undefined ? overrides.q.trim() : initialQuery;
    const projectId = overrides.projectId ?? initialProjectId;
    const priority = overrides.priority ?? initialPriority;
    const status = overrides.status ?? initialStatus;
    const due = overrides.due ?? initialDueFilter;

    if (q) next.set("q", q);
    if (projectId && projectId !== "all") next.set("projectId", projectId);
    if (priority !== "all") next.set("priority", priority);
    if (status !== "all") next.set("status", status);
    if (due !== "all") next.set("due", due);

    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const hasFilters =
    Boolean(initialQuery) ||
    initialProjectId !== "all" ||
    initialPriority !== "all" ||
    initialStatus !== "all" ||
    initialDueFilter !== "all";

  const toggleExpandTask = (taskId: string) => {
    setExpandedTaskIds((prev) => {
      const nextOpen = !prev[taskId];
      if (nextOpen && openCommentsIds[taskId] === undefined) {
        setOpenCommentsIds((cPrev) => ({ ...cPrev, [taskId]: true }));
      }
      return { ...prev, [taskId]: nextOpen };
    });
  };

  const openTaskToComments = (taskId: string) => {
    setExpandedTaskIds((prev) => ({ ...prev, [taskId]: true }));
    setOpenCommentsIds((prev) => ({ ...prev, [taskId]: true }));
  };

  const beginEditTask = (task: EmployeeTaskItem) => {
    setEditingTaskId(task.id);
    setEditTitle(task.title);
    setEditDescription(task.description ?? "");
    setEditLabels(task.labels.join(", "));
    setEditWorkNote("");
    setTaskFeedback((prev) => ({ ...prev, [task.id]: {} }));
  };

  const handleSaveEdit = (taskId: string) => {
    setTaskFeedback((prev) => ({ ...prev, [taskId]: {} }));
    startTransition(async () => {
      const res = await employeeUpdateTaskDetailsAction({
        taskId,
        title: editTitle,
        description: editDescription,
        labels: editLabels,
        workNote: editWorkNote,
      });
      if (!res.success) {
        setTaskFeedback((prev) => ({
          ...prev,
          [taskId]: { err: res.error ?? "Unable to save task details." },
        }));
        return;
      }
      setEditingTaskId(null);
      setEditWorkNote("");
      setTaskFeedback((prev) => ({
        ...prev,
        [taskId]: { ok: res.message ?? "Task updated." },
      }));
      router.refresh();
    });
  };

  const handleStatusChange = (task: EmployeeTaskItem, nextStatus: TaskStatus) => {
    if (nextStatus === task.status) return;
    setTaskFeedback((prev) => ({ ...prev, [task.id]: {} }));
    startTransition(async () => {
      const res = await employeeUpdateTaskStatusAction(task.id, nextStatus);
      if (!res.success) {
        setTaskFeedback((prev) => ({
          ...prev,
          [task.id]: { err: res.error ?? "Unable to update task status." },
        }));
        return;
      }
      setTaskFeedback((prev) => ({
        ...prev,
        [task.id]: {
          ok:
            nextStatus === "IN_REVIEW"
              ? "Task submitted for review."
              : "Task status moved to In Progress.",
        },
      }));
      router.refresh();
    });
  };

  const activeAttachmentTask = attachmentModalTaskId
    ? tasks.find((t) => t.id === attachmentModalTaskId) ?? null
    : null;

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="space-y-3 rounded-2xl border border-border bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateUrl({ q: searchInput });
            }}
            className="flex flex-1 gap-2 max-w-md"
          >
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search my tasks by title or key..."
                aria-label="Search my tasks"
                className="w-full rounded-xl border border-border bg-background py-2 pr-3 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl border border-border bg-white px-4 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
            >
              Search
            </button>
          </form>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <select
            aria-label="Filter by status"
            value={initialStatus}
            onChange={(e) =>
              updateUrl({ status: e.target.value as TaskStatusFilter })
            }
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground/85"
          >
            <option value="all">All Statuses</option>
            <option value="TODO">To Do</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="IN_REVIEW">In Review</option>
            <option value="DONE">Completed</option>
          </select>

          <select
            aria-label="Filter by priority"
            value={initialPriority}
            onChange={(e) =>
              updateUrl({ priority: e.target.value as TaskPriorityFilter })
            }
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground/85"
          >
            <option value="all">All Priorities</option>
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
            <option value="URGENT">Urgent</option>
          </select>

          <select
            aria-label="Filter by project"
            value={initialProjectId}
            onChange={(e) => updateUrl({ projectId: e.target.value })}
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground/85"
          >
            <option value="all">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by due date"
            value={initialDueFilter}
            onChange={(e) =>
              updateUrl({ due: e.target.value as TaskDueFilter })
            }
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground/85"
          >
            <option value="all">All Due Dates</option>
            <option value="overdue">Overdue</option>
            <option value="due_today">Due Today</option>
            <option value="due_this_week">Due This Week</option>
            <option value="no_due_date">No Due Date</option>
          </select>
        </div>
      </div>

      {/* Task List */}
      {tasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-white px-6 py-14 text-center shadow-xs">
          <CheckSquare className="h-8 w-8 text-accent" aria-hidden="true" />
          <h3 className="mt-3 text-base font-bold text-foreground">
            {hasFilters ? "No tasks match your filters" : "No tasks assigned yet"}
          </h3>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            {hasFilters
              ? "Reset your filters to see all assigned tasks."
              : "Tasks assigned to you by an administrator will appear here."}
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                router.push(pathname);
              }}
              className="mt-4 rounded-xl border border-border px-4 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {tasks.map((task) => {
            const overdue = isTaskOverdue(task.dueDate, task.status);
            const isExpanded = Boolean(expandedTaskIds[task.id]);
            const isCommentsOpen = openCommentsIds[task.id] ?? true;
            const isActivityOpen = Boolean(openActivityIds[task.id]);
            const isEditing = editingTaskId === task.id;
            const commentCount = countComments(task);
            const attachmentCount = task.attachments.length;
            const feedback = taskFeedback[task.id];

            return (
              <article
                key={task.id}
                className="overflow-hidden rounded-2xl border border-border bg-white shadow-xs transition-colors hover:border-border/90"
              >
                {/* Collapsed Summary Row */}
                <div className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <div className="pt-0.5">
                      <EmployeeTaskQuickCheckbox
                        taskId={task.id}
                        taskTitle={task.title}
                        status={task.status}
                        onSuccess={(nextStatus) =>
                          setTaskFeedback((prev) => ({
                            ...prev,
                            [task.id]: {
                              ok:
                                nextStatus === "IN_REVIEW"
                                  ? "Task submitted for review."
                                  : "Task moved back to In Progress.",
                            },
                          }))
                        }
                        onError={(err) =>
                          setTaskFeedback((prev) => ({
                            ...prev,
                            [task.id]: { err },
                          }))
                        }
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleExpandTask(task.id)}
                      aria-expanded={isExpanded}
                      className="flex min-w-0 flex-1 items-start gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md border border-accent/45 bg-secondary px-2 py-0.5 font-mono text-[11px] font-bold text-foreground">
                            {task.issueKey}
                          </span>
                          <span
                            className={`truncate text-sm font-semibold ${
                              task.status === "DONE"
                                ? "line-through text-muted-foreground"
                                : "text-foreground"
                            }`}
                          >
                            {task.title}
                          </span>
                        </div>
                        <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                          <FolderKanban
                            className="h-3.5 w-3.5 text-accent"
                            aria-hidden="true"
                          />
                          <span>{task.project.name}</span>
                        </p>
                      </div>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <TaskStatusBadge status={task.status} />
                    <TaskPriorityBadge priority={task.priority} />

                    <span
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs ${
                        overdue
                          ? "border-destructive/35 bg-destructive/10 font-semibold text-destructive"
                          : "border-border bg-background text-muted-foreground"
                      }`}
                    >
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {formatDate(task.dueDate)}
                        {overdue ? " (Overdue)" : ""}
                      </span>
                    </span>

                    <button
                      type="button"
                      onClick={() => openTaskToComments(task.id)}
                      title={`Comments (${commentCount})`}
                      aria-label={`Comments for ${task.title} (${commentCount})`}
                      className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-border bg-background px-2.5 text-xs font-semibold text-foreground/85 transition hover:border-accent/60 hover:bg-secondary"
                    >
                      <MessageSquare
                        className="h-3.5 w-3.5 text-accent"
                        aria-hidden="true"
                      />
                      <span className="font-mono text-[11px]">{commentCount}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setAttachmentModalTaskId(task.id)}
                      title={`Attachments (${attachmentCount})`}
                      aria-label={`Attachments for ${task.title} (${attachmentCount})`}
                      className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-border bg-background px-2.5 text-xs font-semibold text-foreground/85 transition hover:border-accent/60 hover:bg-secondary"
                    >
                      <Paperclip
                        className="h-3.5 w-3.5 text-accent"
                        aria-hidden="true"
                      />
                      <span className="font-mono text-[11px]">{attachmentCount}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleExpandTask(task.id)}
                      aria-expanded={isExpanded}
                      aria-label={isExpanded ? `Collapse ${task.title}` : `Expand ${task.title}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-border bg-background text-muted-foreground transition hover:border-accent/60 hover:bg-secondary hover:text-foreground"
                    >
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {!isExpanded && (feedback?.err || feedback?.ok) && (
                  <div className="border-t border-border px-4 py-2.5">
                    {feedback.err && (
                      <div
                        role="alert"
                        className="flex items-center gap-2 text-xs text-destructive"
                      >
                        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{feedback.err}</span>
                      </div>
                    )}
                    {feedback.ok && (
                      <div
                        role="status"
                        className="flex items-center gap-2 text-xs text-success"
                      >
                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{feedback.ok}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Expanded Task Panel */}
                {isExpanded && (
                  <div className="border-t border-border bg-background/45 p-5 space-y-5">
                    {/* Top Action Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            isEditing
                              ? setEditingTaskId(null)
                              : beginEditTask(task)
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-accent/60 hover:bg-secondary"
                        >
                          {isEditing ? (
                            <>
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                              Close Editor
                            </>
                          ) : (
                            <>
                              <Pencil className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                              Edit Task
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => setAttachmentModalTaskId(task.id)}
                          title="Attachments"
                          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-accent/60 hover:bg-secondary"
                        >
                          <Paperclip className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                          <span>Attachments ({attachmentCount})</span>
                        </button>

                        <Link
                          href={`/employee/tasks/${task.id}`}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3 py-1.5 text-xs font-semibold text-muted-foreground transition hover:border-accent/60 hover:text-foreground"
                        >
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          Full Details
                        </Link>
                      </div>

                      <div className="flex items-center gap-2">
                        <label
                          htmlFor={`task-status-${task.id}`}
                          className="text-xs font-semibold text-muted-foreground"
                        >
                          Status:
                        </label>
                        <select
                          id={`task-status-${task.id}`}
                          value={task.status}
                          disabled={isPending}
                          onChange={(e) =>
                            handleStatusChange(task, e.target.value as TaskStatus)
                          }
                          className="rounded-xl border border-border bg-white px-3 py-1.5 text-xs font-semibold text-foreground focus:border-accent focus:outline-none disabled:opacity-60"
                        >
                          {STATUS_SELECT_OPTIONS.map((opt) => {
                            const isCurrent = opt.value === task.status;
                            const allowed =
                              isCurrent ||
                              canEmployeeTransitionStatus(task.status, opt.value);
                            return (
                              <option
                                key={opt.value}
                                value={opt.value}
                                disabled={!allowed}
                              >
                                {opt.label}
                                {!allowed ? " (Admin Only)" : ""}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                    </div>

                    {feedback?.err && (
                      <div
                        role="alert"
                        className="flex items-center gap-2 rounded-xl border border-destructive/35 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive"
                      >
                        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{feedback.err}</span>
                      </div>
                    )}
                    {feedback?.ok && (
                      <div
                        role="status"
                        className="flex items-center gap-2 rounded-xl border border-success/35 bg-success/12 px-3.5 py-2.5 text-xs text-success"
                      >
                        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{feedback.ok}</span>
                      </div>
                    )}

                    {/* Task Details or Permitted Inline Editor */}
                    {isEditing ? (
                      <div className="rounded-2xl border border-border bg-white p-5 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                          <h4 className="text-sm font-bold text-foreground">
                            Edit Task Details
                          </h4>
                          <span className="text-[11px] text-muted-foreground">
                            Assignee, project, priority &amp; deadline remain admin-managed
                          </span>
                        </div>

                        <div>
                          <label
                            htmlFor={`edit-title-${task.id}`}
                            className="block text-xs font-semibold text-foreground"
                          >
                            Task Title
                          </label>
                          <input
                            id={`edit-title-${task.id}`}
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            className="mt-1.5 w-full rounded-xl border border-border bg-background/50 px-3.5 py-2 text-sm text-foreground focus:border-accent focus:bg-white focus:outline-none focus:ring-2 focus:ring-ring/20"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`edit-desc-${task.id}`}
                            className="block text-xs font-semibold text-foreground"
                          >
                            Description
                          </label>
                          <textarea
                            id={`edit-desc-${task.id}`}
                            rows={4}
                            value={editDescription}
                            onChange={(e) => setEditDescription(e.target.value)}
                            placeholder="Update task details, implementation notes, or context..."
                            className="mt-1.5 w-full rounded-xl border border-border bg-background/50 px-3.5 py-2.5 text-xs leading-relaxed text-foreground focus:border-accent focus:bg-white focus:outline-none focus:ring-2 focus:ring-ring/20"
                          />
                        </div>

                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                          <div>
                            <label
                              htmlFor={`edit-labels-${task.id}`}
                              className="block text-xs font-semibold text-foreground"
                            >
                              Tags / Labels (comma-separated)
                            </label>
                            <input
                              id={`edit-labels-${task.id}`}
                              type="text"
                              value={editLabels}
                              onChange={(e) => setEditLabels(e.target.value)}
                              placeholder="e.g. frontend, api, bugfix"
                              className="mt-1.5 w-full rounded-xl border border-border bg-background/50 px-3.5 py-2 text-xs text-foreground focus:border-accent focus:bg-white focus:outline-none focus:ring-2 focus:ring-ring/20"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor={`edit-note-${task.id}`}
                              className="block text-xs font-semibold text-foreground"
                            >
                              Work Note / Update (optional)
                            </label>
                            <input
                              id={`edit-note-${task.id}`}
                              type="text"
                              value={editWorkNote}
                              onChange={(e) => setEditWorkNote(e.target.value)}
                              placeholder="Optional note posted to task comments..."
                              className="mt-1.5 w-full rounded-xl border border-border bg-background/50 px-3.5 py-2 text-xs text-foreground focus:border-accent focus:bg-white focus:outline-none focus:ring-2 focus:ring-ring/20"
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => setEditingTaskId(null)}
                            className="rounded-xl border border-border bg-white px-4 py-2 text-xs font-semibold text-foreground hover:bg-background"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleSaveEdit(task.id)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
                          >
                            {isPending ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <Save className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            Save Changes
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-border bg-white p-5 space-y-4">
                        <div>
                          <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            Description
                          </h4>
                          <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
                            {task.description ?? "No description provided."}
                          </p>
                        </div>

                        {task.reviewNote && (
                          <div className="rounded-xl border border-warning/45 bg-warning/15 p-3.5 text-xs text-foreground">
                            <p className="font-semibold">Latest Review Feedback</p>
                            <p className="mt-1 whitespace-pre-wrap">{task.reviewNote}</p>
                          </div>
                        )}

                        <div className="grid grid-cols-1 gap-3 border-t border-border pt-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
                          <div>
                            <span className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                              Project
                            </span>
                            <Link
                              href={`/employee/projects/${task.project.id}`}
                              className="mt-0.5 inline-block font-semibold text-accent hover:underline"
                            >
                              {task.project.name}
                            </Link>
                          </div>
                          <div>
                            <span className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                              Assigned By
                            </span>
                            <span className="mt-0.5 block font-semibold text-foreground">
                              {task.createdBy.name ?? task.createdBy.email}
                            </span>
                          </div>
                          <div>
                            <span className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                              Created On
                            </span>
                            <span className="mt-0.5 block font-medium text-foreground">
                              {formatDate(task.createdAt)}
                            </span>
                          </div>
                          <div>
                            <span className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                              Tags
                            </span>
                            <div className="mt-0.5 flex flex-wrap gap-1">
                              {task.labels.length === 0 ? (
                                <span className="text-muted-foreground">None</span>
                              ) : (
                                task.labels.map((label) => (
                                  <span
                                    key={label}
                                    className="rounded-md border border-border bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-foreground"
                                  >
                                    {label}
                                  </span>
                                ))
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Expandable Comments Dropdown (Strictly scoped to this task) */}
                    <div className="overflow-hidden rounded-2xl border border-border bg-white">
                      <button
                        type="button"
                        aria-expanded={isCommentsOpen}
                        onClick={() =>
                          setOpenCommentsIds((prev) => ({
                            ...prev,
                            [task.id]: !(prev[task.id] ?? true),
                          }))
                        }
                        className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition hover:bg-background/60"
                      >
                        <div className="flex items-center gap-2">
                          <MessageSquare
                            className="h-4 w-4 text-accent"
                            aria-hidden="true"
                          />
                          <span className="text-sm font-bold text-foreground">
                            Comments ({commentCount})
                          </span>
                          <span className="hidden text-xs text-muted-foreground sm:inline">
                            &middot; Discuss updates, questions, or blockers
                          </span>
                        </div>
                        {isCommentsOpen ? (
                          <ChevronUp className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                        )}
                      </button>

                      {isCommentsOpen && (
                        <div className="border-t border-border p-4">
                          <CommentsSection
                            targetType="task"
                            targetId={task.id}
                            currentUserId={currentUserId}
                            currentUserRole={currentUserRole}
                            comments={task.comments}
                            title={`Task Discussion`}
                          />
                        </div>
                      )}
                    </div>

                    {/* Expandable Task Activity & History */}
                    <div className="overflow-hidden rounded-2xl border border-border bg-white">
                      <button
                        type="button"
                        aria-expanded={isActivityOpen}
                        onClick={() =>
                          setOpenActivityIds((prev) => ({
                            ...prev,
                            [task.id]: !prev[task.id],
                          }))
                        }
                        className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition hover:bg-background/60"
                      >
                        <div className="flex items-center gap-2">
                          <History
                            className="h-4 w-4 text-accent"
                            aria-hidden="true"
                          />
                          <span className="text-sm font-bold text-foreground">
                            Task Activity &amp; History ({task.activities.length})
                          </span>
                        </div>
                        {isActivityOpen ? (
                          <ChevronUp className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                        )}
                      </button>

                      {isActivityOpen && (
                        <div className="border-t border-border p-4">
                          {task.activities.length === 0 ? (
                            <p className="rounded-xl border border-dashed border-border bg-background p-4 text-center text-xs text-muted-foreground">
                              No activity recorded for this task yet.
                            </p>
                          ) : (
                            <ul className="divide-y divide-border">
                              {task.activities.map((item) => (
                                <li
                                  key={item.id}
                                  className="flex flex-col gap-1 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                                >
                                  <div className="text-xs text-foreground/90">
                                    <span className="font-semibold text-foreground">
                                      {item.actorName}
                                    </span>{" "}
                                    {item.action}
                                    {item.description && (
                                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                                        {item.description}
                                      </p>
                                    )}
                                  </div>
                                  <span className="shrink-0 text-[11px] text-muted-foreground">
                                    {formatDateTime(item.createdAt)}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Attachments Modal */}
      {activeAttachmentTask && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Attachments for ${activeAttachmentTask.title}`}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-primary/50 backdrop-blur-xs"
            onClick={() => setAttachmentModalTaskId(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-transparent shadow-2xl">
            <button
              type="button"
              onClick={() => setAttachmentModalTaskId(null)}
              aria-label="Close attachments panel"
              className="absolute top-3.5 right-3.5 z-20 rounded-xl border border-border bg-white p-1.5 text-muted-foreground shadow-2xs transition-colors hover:bg-secondary hover:text-foreground"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>

            <AttachmentsSection
              targetType="task"
              targetId={activeAttachmentTask.id}
              currentUserId={currentUserId}
              currentUserRole={currentUserRole}
              attachments={activeAttachmentTask.attachments}
              storageStatus={storageStatus}
            />
          </div>
        </div>
      )}
    </div>
  );
}
